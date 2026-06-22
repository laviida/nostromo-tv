import { Injectable, signal, computed } from "@angular/core";

export enum TizenKey {
  LEFT = 37,
  UP = 38,
  RIGHT = 39,
  DOWN = 40,
  ENTER = 13,
  BACK = 10009,
  PLAY = 415,
  PAUSE = 19,
  STOP = 413,
  FF = 417,
  RW = 412,
}

type Direction = "up" | "down" | "left" | "right";

/**
 * Servicio central de navegación D-pad para TV.
 *
 * - `moveFocus()` usa un algoritmo espacial ponderado: penaliza la desalineación
 *   en el eje perpendicular (×3) y prioriza el solapamiento en el eje principal.
 * - `handleKey()` traduce los keyCodes del mando (flechas + Enter) en acciones.
 * - Mantiene memoria de foco por contenedor (`WeakMap`) para restaurar el último
 *   elemento enfocado al volver a una fila/sección.
 */
@Injectable({ providedIn: "root" })
export class TvNavigationService {
  private readonly _focusedElement = signal<HTMLElement | null>(null);
  readonly focusedElement = computed(() => this._focusedElement());

  /** Recuerda el último elemento enfocado dentro de cada contenedor con `data-focus-group`. */
  private readonly focusMemory = new WeakMap<HTMLElement, HTMLElement>();

  registerKeys(): void {
    const w = window as unknown as { tizen?: { tvinputdevice?: { registerKeyBatch?: (keys: string[]) => void } } };
    if (typeof window !== "undefined" && w.tizen?.tvinputdevice?.registerKeyBatch) {
      const supportedKeys = ["MediaPlay", "MediaPause", "MediaStop", "MediaFastForward", "MediaRewind"];
      w.tizen.tvinputdevice.registerKeyBatch(supportedKeys);
    }
  }

  /**
   * Maneja una tecla del mando. Devuelve `true` si la acción fue consumida
   * (para que el router global pueda evitar el comportamiento por defecto).
   */
  handleKey(keyCode: number): boolean {
    switch (keyCode) {
      case TizenKey.LEFT:
        this.moveFocus("left");
        return true;
      case TizenKey.UP:
        this.moveFocus("up");
        return true;
      case TizenKey.RIGHT:
        this.moveFocus("right");
        return true;
      case TizenKey.DOWN:
        this.moveFocus("down");
        return true;
      case TizenKey.ENTER:
        this.clickFocused();
        return true;
      default:
        return false;
    }
  }

  clickFocused(): void {
    const el = this._focusedElement();
    if (!el) return;
    // Los elementos nativos interactivos (button, a) ya disparan click con Enter
    // de forma nativa; sintetizar otro provocaría doble activación. Solo
    // sintetizamos el click para contenedores no nativos (div[tabindex], etc.).
    const tag = el.tagName;
    if (tag === "BUTTON" || tag === "A" || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    el.click();
  }

  /** Devuelve los elementos focusables visibles dentro de `container` (o el documento). */
  getFocusables(container?: HTMLElement | null): HTMLElement[] {
    const root: ParentNode = container ?? document;
    return Array.from(root.querySelectorAll<HTMLElement>(".tv-focusable")).filter((el) => this.isFocusable(el));
  }

  /** Enfoca el primer elemento focusable dentro de `container`. Devuelve true si lo logró. */
  focusFirst(container?: HTMLElement | null): boolean {
    const focusables = this.getFocusables(container);
    if (focusables.length === 0) return false;
    // Restaura la memoria de foco si el contenedor la tiene y sigue visible.
    if (container) {
      const remembered = this.focusMemory.get(container);
      if (remembered && this.isFocusable(remembered) && container.contains(remembered)) {
        this.setFocus(remembered);
        return true;
      }
    }
    this.setFocus(focusables[0]);
    return true;
  }

  moveFocus(direction: Direction): void {
    const current = this._focusedElement();
    const focusables = this.getFocusables();

    // Si no hay foco actual (o se perdió), enfoca el primero disponible.
    if (!current || !this.isFocusable(current)) {
      if (focusables.length) this.setFocus(focusables[0]);
      return;
    }

    const currentRect = current.getBoundingClientRect();
    const currentCx = currentRect.left + currentRect.width / 2;
    const currentCy = currentRect.top + currentRect.height / 2;

    let best: HTMLElement | null = null;
    let bestScore = Infinity;

    for (const el of focusables) {
      if (el === current) continue;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      const dx = cx - currentCx;
      const dy = cy - currentCy;

      let primary: number; // avance en el eje de la dirección (debe ser positivo)
      let perpendicular: number; // desalineación en el eje opuesto
      let overlap: number; // solapamiento en el eje opuesto (mejor cuanto mayor)

      switch (direction) {
        case "left":
          if (rect.right > currentRect.left - 1) continue;
          primary = currentRect.left - rect.right;
          perpendicular = Math.abs(dy);
          overlap = this.axisOverlap(rect.top, rect.bottom, currentRect.top, currentRect.bottom);
          break;
        case "right":
          if (rect.left < currentRect.right - 1) continue;
          primary = rect.left - currentRect.right;
          perpendicular = Math.abs(dy);
          overlap = this.axisOverlap(rect.top, rect.bottom, currentRect.top, currentRect.bottom);
          break;
        case "up":
          if (rect.bottom > currentRect.top - 1) continue;
          primary = currentRect.top - rect.bottom;
          perpendicular = Math.abs(dx);
          overlap = this.axisOverlap(rect.left, rect.right, currentRect.left, currentRect.right);
          break;
        case "down":
          if (rect.top < currentRect.bottom - 1) continue;
          primary = rect.top - currentRect.bottom;
          perpendicular = Math.abs(dx);
          overlap = this.axisOverlap(rect.left, rect.right, currentRect.left, currentRect.right);
          break;
      }

      // Penaliza fuerte la desalineación perpendicular; bonifica el solapamiento.
      const score = Math.max(0, primary) + perpendicular * 3 - overlap * 0.5;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }

    if (best) {
      this.setFocus(best);
    }
  }

  setFocus(element: HTMLElement): void {
    element.focus();
    this._focusedElement.set(element);
    this.rememberFocus(element);
  }

  /** Limpia la referencia al elemento enfocado (p. ej. al cambiar de ruta). */
  clearFocus(): void {
    this._focusedElement.set(null);
  }

  private rememberFocus(element: HTMLElement): void {
    const group = element.closest<HTMLElement>("[data-focus-group]");
    if (group) this.focusMemory.set(group, element);
  }

  private axisOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
    return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
  }

  private isFocusable(el: HTMLElement): boolean {
    if (el.offsetParent === null && el.getClientRects().length === 0) return false;
    if (el.hasAttribute("hidden")) return false;
    if (el.getAttribute("aria-hidden") === "true") return false;
    const disabled = (el as HTMLButtonElement).disabled;
    if (disabled) return false;
    return true;
  }
}
