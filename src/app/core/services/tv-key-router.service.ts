import { DestroyRef, Injectable, inject } from "@angular/core";
import { TizenKey, TvNavigationService } from "./tv-navigation.service";

/** Un handler de Back devuelve `true` si consumió el evento (no propagar al siguiente). */
export type BackHandler = () => boolean;

/**
 * Único listener global de `keydown`. Delega la navegación direccional/Enter a
 * `TvNavigationService` y gestiona una PILA de handlers para la tecla Back
 * (Tizen 10009 / Escape / Backspace), de modo que la vista superior la atienda
 * primero (overlays, players, etc.).
 *
 * Se inicializa una sola vez desde `TvShellComponent`.
 */
@Injectable({ providedIn: "root" })
export class TvKeyRouterService {
  private readonly tvNav = inject(TvNavigationService);

  private readonly backHandlers: BackHandler[] = [];
  private listener: ((event: KeyboardEvent) => void) | null = null;

  /**
   * Cuando está suspendida, NO se delega la navegación direccional/Enter a
   * `TvNavigationService` (el Back sigue funcionando). La usa el reproductor,
   * que gestiona las flechas para hacer seek.
   */
  private navigationSuspended = false;

  /** Inicializa el listener global. Idempotente. */
  init(): void {
    if (this.listener || typeof window === "undefined") return;
    this.listener = (event: KeyboardEvent) => this.onKeyDown(event);
    window.addEventListener("keydown", this.listener);
  }

  dispose(): void {
    if (this.listener) {
      window.removeEventListener("keydown", this.listener);
      this.listener = null;
    }
  }

  /** Suspende la delegación direccional (Back sigue activo). */
  suspendNavigation(): void {
    this.navigationSuspended = true;
  }

  /** Reanuda la delegación direccional. */
  resumeNavigation(): void {
    this.navigationSuspended = false;
  }

  /**
   * Registra un handler de Back en la cima de la pila. Devuelve una función para
   * desregistrarlo. Si se pasa un `DestroyRef`, se auto-desregistra al destruir.
   */
  pushBackHandler(handler: BackHandler, destroyRef?: DestroyRef): () => void {
    this.backHandlers.push(handler);
    const remove = () => this.popBackHandler(handler);
    if (destroyRef) destroyRef.onDestroy(remove);
    return remove;
  }

  popBackHandler(handler: BackHandler): void {
    const idx = this.backHandlers.lastIndexOf(handler);
    if (idx !== -1) this.backHandlers.splice(idx, 1);
  }

  private onKeyDown(event: KeyboardEvent): void {
    const code = event.keyCode;

    // Back / Escape / Backspace → recorrer la pila de handlers de arriba a abajo.
    if (code === TizenKey.BACK || event.key === "Escape" || code === 8) {
      event.preventDefault();
      for (let i = this.backHandlers.length - 1; i >= 0; i--) {
        if (this.backHandlers[i]()) return;
      }
      return;
    }

    if (this.navigationSuspended) return;

    // Navegación direccional / Enter → delega en TvNavigationService.
    // En campos de texto, dejamos LEFT/RIGHT (mover cursor) y Enter (submit/click)
    // al comportamiento nativo; solo UP/DOWN permite salir del campo.
    if (
      this.isTextInput(event.target) &&
      (code === TizenKey.LEFT || code === TizenKey.RIGHT || code === TizenKey.ENTER)
    ) {
      return;
    }

    if (this.tvNav.handleKey(code)) {
      // No prevenir default para Enter (deja activación nativa de botones/forms).
      if (code !== TizenKey.ENTER) event.preventDefault();
    }
  }

  private isTextInput(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable;
  }
}
