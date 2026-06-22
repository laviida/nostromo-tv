import { ChangeDetectionStrategy, Component, input } from "@angular/core";

@Component({
  selector: "app-player-loading",
  template: `
    <div class="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-10 gap-6">
      <div
        class="w-20 h-20 border-4 border-nostromo-primary/30 border-t-nostromo-primary rounded-full animate-spin"
      ></div>
      @if (title()) {
        <p class="text-xl text-nostromo-text font-medium">{{ title() }}</p>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerLoadingComponent {
  readonly title = input<string>("");
}
