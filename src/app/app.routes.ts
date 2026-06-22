import { Routes } from "@angular/router";
import { authGuard } from "./core/guards/auth.guard";

export const routes: Routes = [
  {
    path: "login",
    loadComponent: () => import("./features/auth/login.component").then((m) => m.LoginComponent),
  },
  {
    path: "",
    canActivate: [authGuard],
    loadComponent: () => import("./layout/tv-shell.component").then((m) => m.TvShellComponent),
    children: [
      {
        path: "",
        loadComponent: () => import("./features/home/home.component").then((m) => m.HomeComponent),
      },
      {
        path: "browse/:libraryId",
        loadComponent: () => import("./features/browse/browse.component").then((m) => m.BrowseComponent),
      },
      {
        path: "search",
        loadComponent: () => import("./features/search/search.component").then((m) => m.SearchComponent),
      },
      {
        path: "series/:id",
        loadComponent: () =>
          import("./features/series-detail/series-detail.component").then((m) => m.SeriesDetailComponent),
      },
      {
        path: "detail/:id",
        loadComponent: () => import("./features/detail/detail.component").then((m) => m.DetailComponent),
      },
    ],
  },
  {
    path: "player/:id",
    canActivate: [authGuard],
    loadComponent: () => import("./features/player/player.component").then((m) => m.PlayerComponent),
  },
  {
    path: "**",
    redirectTo: "",
  },
];
