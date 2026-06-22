import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { TvNavigationService } from "../../core/services/tv-navigation.service";
import { TvKeyRouterService } from "../../core/services/tv-key-router.service";
import { PlayerControlsComponent } from "./components/player-controls.component";
import { PlayerErrorComponent } from "./components/player-error.component";
import { PlayerInfoComponent } from "./components/player-info.component";
import { PlayerLoadingComponent } from "./components/player-loading.component";
import { PlayerSettingsComponent } from "./components/player-settings.component";
import { PlayerService } from "./services/player.service";

type SettingsTab = "subtitles" | "audio" | "quality";

const CONTROLS_HIDE_DELAY_MS = 5000;
const INFO_HIDE_DELAY_MS = 3000;

@Component({
  selector: "app-player",
  imports: [
    PlayerControlsComponent,
    PlayerInfoComponent,
    PlayerErrorComponent,
    PlayerLoadingComponent,
    PlayerSettingsComponent,
  ],
  providers: [PlayerService],
  template: `
    <div class="w-full h-full bg-black relative">
      <div #host class="absolute inset-0"></div>

      @if (status() === "loading") {
        <app-player-loading [title]="title()" />
      }

      @if (status() === "error" && error(); as err) {
        <app-player-error [error]="err" (retry)="retry()" (exit)="exit()" />
      } @else {
        <app-player-controls
          [title]="title()"
          [paused]="paused()"
          [currentTime]="currentTime()"
          [duration]="duration()"
          [buffered]="buffered()"
          [visible]="controlsVisible() && !settingsVisible()"
          [volume]="volume()"
          [muted]="muted()"
          [hasSettings]="hasSettings()"
          (togglePlay)="togglePlayPause()"
          (rewind10)="seekRelative(-10)"
          (forward10)="seekRelative(10)"
          (rewind30)="seekRelative(-30)"
          (forward30)="seekRelative(30)"
          (volumeUp)="changeVolume(0.05)"
          (volumeDown)="changeVolume(-0.05)"
          (toggleMute)="toggleMute()"
          (openSettings)="openSettings()"
        />

        <app-player-info [title]="title()" [subtitle]="subtitle()" [visible]="infoVisible()" />

        @if (settingsVisible()) {
          <app-player-settings
            [info]="playbackInfo()"
            [selection]="selection()"
            [tab]="settingsTab()"
            (changeTab)="settingsTab.set($event)"
            (selectSubtitle)="onSelectSubtitle($event)"
            (selectAudio)="onSelectAudio($event)"
            (selectQuality)="onSelectQuality($event)"
          />
        }
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100vh;
    }
  `,
  host: {
    "(window:keydown)": "onKey($event)",
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly playerService = inject(PlayerService);
  private readonly tvNav = inject(TvNavigationService);
  private readonly keyRouter = inject(TvKeyRouterService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly hostEl = viewChild.required<ElementRef<HTMLDivElement>>("host");

  readonly status = this.playerService.status;
  readonly error = this.playerService.error;
  readonly currentTime = this.playerService.currentTime;
  readonly duration = this.playerService.duration;
  readonly buffered = this.playerService.bufferedPercent;
  readonly paused = this.playerService.paused;
  readonly volume = this.playerService.volume;
  readonly muted = this.playerService.muted;
  readonly playbackInfo = this.playerService.playbackInfo;
  readonly selection = this.playerService.selection;

  readonly controlsVisible = signal(true);
  readonly infoVisible = signal(false);
  readonly settingsVisible = signal(false);
  readonly settingsTab = signal<SettingsTab>("subtitles");

  readonly hasSettings = computed(() => {
    const info = this.playbackInfo();
    if (!info) return false;
    return info.subtitles.length > 0 || info.audioTracks.length > 1 || info.qualities.length > 1;
  });

  readonly title = signal("");
  readonly subtitle = signal("");

  private mediaId: string | null = null;
  private restart = false;
  private hideControlsTimer: ReturnType<typeof setTimeout> | null = null;
  private hideInfoTimer: ReturnType<typeof setTimeout> | null = null;
  private closeSettingsHandler: (() => void) | null = null;
  /** Debounce para seeks relativos: solo el último se ejecuta. */
  private seekDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingSeekDelta: number | null = null;

  ngOnInit(): void {
    this.tvNav.registerKeys();
    // El reproductor gestiona las flechas para hacer seek: suspendemos la
    // navegación espacial global y enrutamos Back al key router (prioritario).
    this.keyRouter.suspendNavigation();
    this.keyRouter.pushBackHandler(() => {
      this.exit();
      return true;
    }, this.destroyRef);
    this.mediaId = this.route.snapshot.paramMap.get("id");
    this.restart = this.route.snapshot.queryParamMap.get("restart") === "1";
    if (!this.mediaId) {
      this.router.navigate(["/"]);
      return;
    }
  }

  ngAfterViewInit(): void {
    if (!this.mediaId) return;
    this.playerService.attach(this.hostEl().nativeElement);
    void this.playerService.loadMedia(this.mediaId, { restart: this.restart }).then(() => this.updateTitles());
    this.showControls();
  }

  ngOnDestroy(): void {
    this.clearTimers();
    if (this.seekDebounceTimer) {
      clearTimeout(this.seekDebounceTimer);
      this.seekDebounceTimer = null;
    }
    this.keyRouter.resumeNavigation();
    this.playerService.dispose();
  }

  onKey(event: KeyboardEvent): void {
    const code = event.keyCode;

    // BACK lo gestiona el TvKeyRouterService (handler prioritario en ngOnInit).
    if (code === 10009 || event.key === "Escape") {
      return;
    }

    // Con los ajustes abiertos, el D-pad navega entre opciones (key router).
    if (this.settingsVisible()) {
      return;
    }

    switch (event.key) {
      case "Enter":
      case " ":
        event.preventDefault();
        this.togglePlayPause();
        return;
      case "ArrowLeft":
        event.preventDefault();
        this.seekRelative(-10);
        return;
      case "ArrowRight":
        event.preventDefault();
        this.seekRelative(10);
        return;
      case "ArrowUp":
        event.preventDefault();
        this.showInfo();
        return;
      case "ArrowDown":
        event.preventDefault();
        this.showControls();
        return;
      case "+":
      case "=":
        event.preventDefault();
        this.changeVolume(0.05);
        return;
      case "-":
        event.preventDefault();
        this.changeVolume(-0.05);
        return;
      case "m":
      case "M":
        event.preventDefault();
        this.toggleMute();
        return;
    }

    // Tizen media keys
    switch (code) {
      case 415: // MediaPlay
        event.preventDefault();
        void this.playerService.play();
        this.showControls();
        return;
      case 19: // MediaPause
        event.preventDefault();
        this.playerService.pause();
        this.showControls();
        return;
      case 413: // MediaStop
        event.preventDefault();
        this.playerService.pause();
        this.exit();
        return;
      case 417: // MediaFastForward
        event.preventDefault();
        this.seekRelative(30);
        return;
      case 412: // MediaRewind
        event.preventDefault();
        this.seekRelative(-30);
        return;
    }
  }

  togglePlayPause(): void {
    this.playerService.togglePlayPause();
    this.showControls();
  }

  seekRelative(delta: number): void {
    // Clear any pending debounce
    if (this.seekDebounceTimer) {
      clearTimeout(this.seekDebounceTimer);
      console.debug("[Player] Seek relativo debounce: ignorado delta", delta, "pending", this.pendingSeekDelta);
    }

    this.pendingSeekDelta = delta;
    this.seekDebounceTimer = setTimeout(() => {
      this.seekDebounceTimer = null;
      if (this.pendingSeekDelta !== null) {
        console.debug("[Player] Seek relativo ejecutado:", this.pendingSeekDelta);
        this.playerService.seekRelative(this.pendingSeekDelta!);
        this.pendingSeekDelta = null;
      }
    }, 500);

    this.showControls();
  }

  changeVolume(delta: number): void {
    this.playerService.setVolume(this.volume() + delta);
    this.showControls();
  }

  toggleMute(): void {
    this.playerService.toggleMute();
    this.showControls();
  }

  openSettings(): void {
    if (this.settingsVisible()) return;
    this.settingsVisible.set(true);
    // Reactivamos la navegación espacial para moverse entre las opciones.
    this.keyRouter.resumeNavigation();
    this.closeSettingsHandler = this.keyRouter.pushBackHandler(() => {
      this.closeSettings();
      return true;
    });
    requestAnimationFrame(() => this.tvNav.focusFirst(document.querySelector("app-player-settings") as HTMLElement));
  }

  closeSettings(): void {
    if (!this.settingsVisible()) return;
    this.settingsVisible.set(false);
    this.closeSettingsHandler?.();
    this.closeSettingsHandler = null;
    this.keyRouter.suspendNavigation();
    this.showControls();
  }

  onSelectSubtitle(index: number | null): void {
    this.playerService.setSubtitleTrack(index);
  }

  onSelectAudio(index: number): void {
    this.playerService.setAudioTrack(index);
  }

  onSelectQuality(profile: string): void {
    this.playerService.setQuality(profile);
  }

  retry(): void {
    if (!this.mediaId) return;
    // Reconstruir el player desde cero
    this.playerService.dispose();
    this.playerService.attach(this.hostEl().nativeElement);
    void this.playerService.loadMedia(this.mediaId, { restart: this.restart }).then(() => this.updateTitles());
    this.showControls();
  }

  exit(): void {
    this.playerService.reportProgressNow();
    this.playerService.dispose();
    const item = this.playerService.mediaItem();
    if (item?.seriesId) {
      this.router.navigate(["/series", item.seriesId]);
      return;
    }
    if (item) {
      this.router.navigate(["/detail", item.id]);
      return;
    }
    this.router.navigate(["/"]);
  }

  private showControls(): void {
    this.controlsVisible.set(true);
    if (this.hideControlsTimer) clearTimeout(this.hideControlsTimer);
    this.hideControlsTimer = setTimeout(() => {
      if (!this.paused()) this.controlsVisible.set(false);
    }, CONTROLS_HIDE_DELAY_MS);
  }

  private showInfo(): void {
    this.infoVisible.set(true);
    if (this.hideInfoTimer) clearTimeout(this.hideInfoTimer);
    this.hideInfoTimer = setTimeout(() => this.infoVisible.set(false), INFO_HIDE_DELAY_MS);
  }

  private updateTitles(): void {
    const item = this.playerService.mediaItem();
    if (!item) return;
    if (item.seasonNumber != null && item.episodeNumber != null) {
      const code = `T${item.seasonNumber}E${item.episodeNumber}`;
      this.title.set(`${item.title} · ${code}`);
      this.subtitle.set(item.episodeTitle ?? "");
    } else {
      this.title.set(item.title);
      this.subtitle.set(item.year ? String(item.year) : "");
    }
  }

  private clearTimers(): void {
    if (this.hideControlsTimer) clearTimeout(this.hideControlsTimer);
    if (this.hideInfoTimer) clearTimeout(this.hideInfoTimer);
    if (this.seekDebounceTimer) clearTimeout(this.seekDebounceTimer);
    this.hideControlsTimer = null;
    this.hideInfoTimer = null;
    this.seekDebounceTimer = null;
  }
}
