import { Directive, ElementRef, inject, input, output } from "@angular/core";
import { TvNavigationService } from "../services/tv-navigation.service";

/**
 * Marca un elemento como navegable por D-pad. Añade `tabindex="0"` y la clase
 * `.tv-focusable`, registra el foco en `TvNavigationService` y centra el
 * elemento en pantalla al recibir foco.
 *
 * Usa el objeto `host` (no `@HostListener`) según las reglas del proyecto.
 */
@Directive({
  selector: "[tvFocusable]",
  host: {
    tabindex: "0",
    class: "tv-focusable",
    "(focus)": "onFocus()",
    "(blur)": "onBlur()",
  },
})
export class TvFocusableDirective {
  /** Identificador opcional del grupo (fila) al que pertenece el elemento. */
  readonly tvFocusableGroup = input<string | undefined>(undefined);

  /** Emite cuando el elemento recibe foco. */
  readonly focusEnter = output<void>();

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly tvNav = inject(TvNavigationService);

  onFocus(): void {
    const node = this.el.nativeElement;
    this.tvNav.setFocus(node);
    this.focusEnter.emit();
    node.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }

  onBlur(): void {
    // El estado de foco se recalcula en cada `setFocus`; no hace falta limpiarlo aquí.
  }
}
