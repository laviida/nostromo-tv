import { Component, ChangeDetectionStrategy, signal, inject, OnInit, computed } from "@angular/core";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { AuthService } from "../core/services/auth.service";
import { LibrariesService } from "../core/services/libraries.service";

@Component({
  selector: "app-tv-navbar",
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav
      class="fixed top-0 left-0 right-0 z-50 flex items-center px-[var(--tv-safe-x)] h-16 transition-all duration-300"
      [class.bg-transparent]="!scrolled()"
      [class.bg-nostromo-bg]="scrolled()"
      [style.background]="
        scrolled()
          ? 'linear-gradient(to bottom, var(--color-nostromo-bg) 0%, var(--color-nostromo-bg) 80%, transparent 100%)'
          : 'linear-gradient(to bottom, rgba(0,4,12,0.8) 0%, transparent 100%)'
      "
    >
      <!-- Logo -->
      <div class="flex items-center gap-2 mr-10">
        <span class="text-xl font-bold text-nostromo-primary tracking-wider">NOSTROMO</span>
      </div>

      <!-- Navigation Links -->
      <div class="flex items-center gap-1">
        <a
          routerLink="/"
          routerLinkActive="text-nostromo-text border-b-2 border-nostromo-primary"
          [routerLinkActiveOptions]="{ exact: true }"
          class="tv-focusable px-4 py-2 rounded text-sm font-medium text-nostromo-text-muted hover:text-nostromo-text transition-colors"
          tabindex="0"
        >
          Inicio
        </a>
        @for (lib of libraries(); track lib.id) {
          <a
            [routerLink]="['/browse', lib.id]"
            routerLinkActive="text-nostromo-text border-b-2 border-nostromo-primary"
            class="tv-focusable px-4 py-2 rounded text-sm font-medium text-nostromo-text-muted hover:text-nostromo-text transition-colors"
            tabindex="0"
          >
            {{ lib.name }}
          </a>
        }
        <a
          routerLink="/search"
          routerLinkActive="text-nostromo-text border-b-2 border-nostromo-primary"
          class="tv-focusable ml-4 px-4 py-2 rounded text-sm font-medium text-nostromo-text-muted hover:text-nostromo-text transition-colors flex items-center gap-2"
          tabindex="0"
          aria-label="Buscar"
        >
          <i class="pi pi-search"></i>
          <span>Buscar</span>
        </a>
      </div>

      <!-- Right side: user info -->
      <div class="ml-auto flex items-center gap-4">
        <span class="text-sm text-nostromo-text-muted">{{ userEmail() }}</span>
      </div>
    </nav>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvNavbarComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly librariesService = inject(LibrariesService);

  readonly scrolled = signal(false);
  readonly userEmail = this.auth.userEmail;
  readonly libraries = computed(() => this.librariesService.libraries());

  ngOnInit(): void {
    this.librariesService.list().subscribe({ error: () => undefined });
  }

  setScrolled(value: boolean): void {
    this.scrolled.set(value);
  }
}
