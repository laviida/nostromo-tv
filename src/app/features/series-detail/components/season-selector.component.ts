import { Component, ChangeDetectionStrategy, input, output } from "@angular/core";
import { Season } from "../../../shared/models/series.model";

@Component({
  selector: "app-season-selector",
  template: `
    <div class="flex gap-3 overflow-x-auto py-2 px-(--tv-safe-x)">
      @for (season of seasons(); track season.id) {
        <button
          class="tv-focusable rounded font-semibold transition-colors flex flex-col items-center justify-center"
          [class.bg-nostromo-primary]="season.seasonNumber === selected()"
          [class.text-nostromo-bg]="season.seasonNumber === selected()"
          [class.bg-nostromo-surface-light]="season.seasonNumber !== selected()"
          [class.text-nostromo-text]="season.seasonNumber !== selected()"
          [style.width.px]="120"
          [style.height.px]="80"
          tabindex="0"
          (click)="select(season.seasonNumber)"
          (keydown.enter)="select(season.seasonNumber)"
        >
          <span class="text-sm uppercase opacity-70">Temporada</span>
          <span class="text-2xl">{{ season.seasonNumber }}</span>
        </button>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeasonSelectorComponent {
  readonly seasons = input.required<Season[]>();
  readonly selected = input.required<number>();
  readonly seasonChange = output<number>();

  select(n: number): void {
    if (n !== this.selected()) {
      this.seasonChange.emit(n);
    }
  }
}
