import { Component, ChangeDetectionStrategy, input } from "@angular/core";

@Component({
  selector: "app-player-info",
  template: `
    <div
      class="absolute top-0 left-0 right-0 bg-linear-to-b from-black/70 to-transparent px-(--tv-safe-x) pt-(--tv-safe-y) pb-16 transition-opacity duration-300"
      [class.opacity-0]="!visible()"
      [class.pointer-events-none]="!visible()"
    >
      <h2 class="text-3xl font-bold text-nostromo-text">{{ title() }}</h2>
      @if (subtitle()) {
        <p class="text-lg text-nostromo-text-muted mt-1">{{ subtitle() }}</p>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerInfoComponent {
  readonly title = input<string>("");
  readonly subtitle = input<string>("");
  readonly visible = input<boolean>(false);
}
