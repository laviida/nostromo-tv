import {
  Component,
  ChangeDetectionStrategy,
  inject,
  viewChild,
  ElementRef,
  afterNextRender,
  DestroyRef,
  OnInit,
} from "@angular/core";
import { RouterOutlet, Router, NavigationEnd } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { filter } from "rxjs";
import { TvNavbarComponent } from "./tv-navbar.component";
import { TvKeyRouterService } from "../core/services/tv-key-router.service";
import { TvNavigationService } from "../core/services/tv-navigation.service";

@Component({
  selector: "app-tv-shell",
  imports: [RouterOutlet, TvNavbarComponent],
  template: `
    <app-tv-navbar #navbar />
    <main class="h-full w-full overflow-y-auto overflow-x-hidden" (scroll)="onScroll($event)" #mainContent>
      <router-outlet />
    </main>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
      position: relative;
    }
    main {
      scrollbar-width: none;
    }
    main::-webkit-scrollbar {
      display: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvShellComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly keyRouter = inject(TvKeyRouterService);
  private readonly tvNav = inject(TvNavigationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly navbar = viewChild<TvNavbarComponent>("navbar");
  private readonly mainContent = viewChild<ElementRef<HTMLElement>>("mainContent");

  /** Marca que el siguiente render debe reclamar el foco inicial de la vista. */
  private pendingFocus = true;

  constructor() {
    this.keyRouter.init();

    // Tras cada render, si hay foco pendiente por cambio de ruta, enfoca el primero.
    afterNextRender(() => this.claimFocusIfPending());

    // Reaccionar a cada navegación para reclamar foco en la nueva vista.
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.pendingFocus = true;
        // Permite que la vista renderice antes de buscar focusables.
        requestAnimationFrame(() => requestAnimationFrame(() => this.claimFocusIfPending()));
      });
  }

  ngOnInit(): void {
    // Handler base de Back: vuelve a Inicio (las vistas pueden anteponer el suyo).
    this.keyRouter.pushBackHandler(() => {
      if (this.router.url === "/" || this.router.url === "") return false;
      this.router.navigate(["/"]);
      return true;
    }, this.destroyRef);
  }

  onScroll(event: Event): void {
    const target = event.target as HTMLElement;
    this.navbar()?.setScrolled(target.scrollTop > 50);
  }

  private claimFocusIfPending(): void {
    if (!this.pendingFocus) return;
    const container = this.mainContent()?.nativeElement;
    if (this.tvNav.focusFirst(container)) {
      this.pendingFocus = false;
    }
  }
}
