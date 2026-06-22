import { Component, ChangeDetectionStrategy, inject } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { TvKeyRouterService } from "./core/services/tv-key-router.service";
import { TvNavigationService } from "./core/services/tv-navigation.service";

@Component({
  selector: "app-root",
  imports: [RouterOutlet],
  template: `<router-outlet />`,
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  private readonly keyRouter = inject(TvKeyRouterService);
  private readonly tvNav = inject(TvNavigationService);

  constructor() {
    // Listener global de teclado activo en toda la app (incluido el login,
    // que vive fuera del shell). Registra también las media keys de Tizen.
    this.tvNav.registerKeys();
    this.keyRouter.init();
  }
}
