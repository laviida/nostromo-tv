import { Component, ChangeDetectionStrategy, signal, inject, ElementRef, afterNextRender } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { FloatLabelModule } from "primeng/floatlabel";
import { InputTextModule } from "primeng/inputtext";
import { PasswordModule } from "primeng/password";
import { ButtonModule } from "primeng/button";
import { TvFocusableDirective } from "../../core/directives/tv-focusable.directive";
import { TvNavigationService } from "../../core/services/tv-navigation.service";
import { AuthService } from "../../core/services/auth.service";

@Component({
  selector: "app-login",
  imports: [FormsModule, FloatLabelModule, InputTextModule, PasswordModule, ButtonModule, TvFocusableDirective],
  template: `
    <div class="tv-safe-area h-full flex items-center justify-center">
      <div class="w-[480px] bg-[var(--color-nostromo-surface)] rounded-2xl p-12">
        <h1 class="tv-title text-center mb-8">Nostromo</h1>
        <p class="tv-body text-center text-[var(--color-nostromo-text-muted)] mb-8">Inicia sesión para continuar</p>

        @if (error()) {
          <div class="bg-red-900/50 border border-red-500 rounded-lg p-4 mb-6 text-center">
            <p class="text-red-300">{{ error() }}</p>
          </div>
        }

        <div class="flex flex-col gap-7 w-full">
          <p-floatlabel variant="on">
            <input pInputText id="email" type="email" [(ngModel)]="email" tvFocusable fluid autocomplete="email" />
            <label for="email">Email</label>
          </p-floatlabel>

          <p-floatlabel variant="on">
            <p-password
              id="password"
              [(ngModel)]="password"
              [feedback]="false"
              [toggleMask]="true"
              inputStyleClass="tv-focusable"
              fluid
              autocomplete="current-password"
            />
            <label for="password">Contraseña</label>
          </p-floatlabel>

          <p-button
            [label]="loading() ? 'Entrando…' : 'Iniciar sesión'"
            [disabled]="loading()"
            styleClass="w-full tv-focusable"
            (onClick)="onLogin()"
          />
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  email = "";
  password = "";
  loading = signal(false);
  error = signal<string | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly tvNav = inject(TvNavigationService);

  constructor(private readonly authService: AuthService) {
    afterNextRender(() => this.tvNav.focusFirst(this.host.nativeElement));
  }

  onLogin(): void {
    this.loading.set(true);
    this.error.set(null);

    this.authService.login(this.email, this.password).subscribe({
      next: (response) => {
        this.authService.handleLoginSuccess(response);
        this.loading.set(false);
      },
      error: () => {
        this.error.set("Credenciales inválidas");
        this.loading.set(false);
      },
    });
  }
}
