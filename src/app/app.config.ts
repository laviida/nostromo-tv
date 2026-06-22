import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from "@angular/core";
import { provideRouter } from "@angular/router";
import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { provideAnimationsAsync } from "@angular/platform-browser/animations/async";
import { providePrimeNG } from "primeng/config";
import Aura from "@primeuix/themes/aura";
import { definePreset } from "@primeuix/styled";

import { routes } from "./app.routes";
import { authInterceptor } from "./core/interceptors/auth.interceptor";

const NostromoPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: "#caf0f8",
      100: "#ade8f4",
      200: "#90e0ef",
      300: "#48cae4",
      400: "#00b4d8",
      500: "#0096c7",
      600: "#0077b6",
      700: "#023e8a",
      800: "#03045e",
      900: "#010326",
      950: "#000114",
    },
    colorScheme: {
      dark: {
        surface: {
          0: "#0f0f0f",
          50: "#1a1a2e",
          100: "#16213e",
          200: "#1e1e2e",
          300: "#2d2d44",
          400: "#3d3d54",
          500: "#4d4d64",
          600: "#6c6c7c",
          700: "#8c8c9c",
          800: "#a0a0b0",
          900: "#d0d0e0",
          950: "#f0f0ff",
        },
      },
    },
  },
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAnimationsAsync(),
    providePrimeNG({
      theme: {
        preset: NostromoPreset,
        options: {
          darkModeSelector: ".dark-mode",
          cssLayer: false,
        },
      },
    }),
  ],
};
