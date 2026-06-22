import { Component, ChangeDetectionStrategy, input, output, signal, viewChild, ElementRef } from "@angular/core";
import { PosterCardComponent } from "../poster-card/poster-card.component";
import { CardItem } from "../../models/card-item.model";

/**
 * Fila horizontal de tarjetas navegable por D-pad. Centra la tarjeta enfocada
 * en el viewport y aplica `content-visibility:auto` para no pintar cientos de
 * pósters fuera de pantalla.
 */
@Component({
  selector: "app-media-row",
  imports: [PosterCardComponent],
  template: `
    <section class="flex flex-col gap-3 py-4" [attr.data-focus-group]="rowId()">
      <h2 class="text-2xl font-semibold text-nostromo-text px-(--tv-safe-x)">{{ title() }}</h2>

      <div #viewport class="tv-row">
        @for (item of items(); track item.id; let i = $index) {
          <app-poster-card
            class="tv-row-item"
            [item]="item"
            [width]="cardWidth()"
            [group]="rowId()"
            (select)="selectItem.emit($event)"
            (focusEnter)="onFocus(i)"
          />
        }
      </div>
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
    .tv-row-item {
      content-visibility: auto;
      contain-intrinsic-size: 300px 200px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MediaRowComponent {
  readonly title = input.required<string>();
  readonly items = input.required<CardItem[]>();
  readonly rowId = input.required<string>();
  readonly cardWidth = input<number>(200);

  readonly selectItem = output<CardItem>();

  readonly viewport = viewChild<ElementRef<HTMLElement>>("viewport");
  readonly focusedIndex = signal(0);

  onFocus(index: number): void {
    this.focusedIndex.set(index);
    this.scrollItemIntoView(index);
  }

  private scrollItemIntoView(index: number): void {
    const viewport = this.viewport()?.nativeElement;
    if (!viewport) return;
    const child = viewport.children.item(index) as HTMLElement | null;
    if (!child) return;
    const target = child.offsetLeft - (viewport.clientWidth - child.clientWidth) / 2;
    viewport.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }
}
