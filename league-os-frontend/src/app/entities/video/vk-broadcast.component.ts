import {
    Component,
    ElementRef,
    OnDestroy,
    AfterViewInit,
    ViewChild,
    Input,
    Output,
    EventEmitter,
    signal,
    inject,
    ChangeDetectionStrategy,
    OnInit,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { trustedVkEmbed } from './video-player.component';
import { PublicVideo } from './video.api';

interface VkPlayer {
    on(name: string, fn: (data: { videoId?: string | number }) => void): void;
    getDuration(): number;
    getCurrentTime(): number;
    play(): void;
    seek(seconds: number): void;
    mute(): void;
    unmute(): void;
    isMuted(): boolean;
    destroy(): void;
}
type VkFactory = (frame: HTMLIFrameElement) => VkPlayer;
let loading: Promise<VkFactory> | undefined;
function loadVk() {
    const factory = () =>
        (window as Window & { VK?: { VideoPlayer?: VkFactory } }).VK
            ?.VideoPlayer;
    const ready = factory();
    if (ready) return Promise.resolve(ready);
    return (loading ??= new Promise<VkFactory>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://vk.ru/js/api/videoplayer.js';
        const fail = () => {
            script.remove();
            loading = undefined;
            reject(new Error('VK SDK'));
        };
        script.onerror = fail;
        script.onload = () => {
            const player = factory();
            if (player) resolve(player);
            else fail();
        };
        document.head.append(script);
    }));
}

// A parent recreates the component at a programme boundary, including single-item loops.
@Component({
    selector: 'app-vk-broadcast',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @if (url) {
            <iframe
                #frame
                [src]="url"
                [title]="video.title"
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                allowfullscreen
                referrerpolicy="strict-origin-when-cross-origin"
            ></iframe>
        }
        @if (note()) {
            <p role="status">{{ note() }}</p>
        }
    `,
    styles: `
        :host {
            display: block;
        }
        iframe {
            display: block;
            width: 100%;
            aspect-ratio: 16/9;
            border: 0;
            background: #000;
        }
        p {
            color: var(--brand-muted);
            padding: 8px 12px;
            margin: 0;
            font-size: 13px;
        }
    `,
})
export class VkBroadcastComponent implements OnInit, AfterViewInit, OnDestroy {
    @Input({ required: true }) video!: PublicVideo;
    @Input() offset = 0;
    @Input() broadcast = false;
    @Input() compact = false;
    @Input() muted = true;
    @Input() set cue(value: { second: number } | null) {
        if (value) this.playAt(value.second);
    }
    @Output() muteChange = new EventEmitter<boolean>();
    @Output() unavailable = new EventEmitter<void>();
    @Output() duration = new EventEmitter<number>();
    @ViewChild('frame') frame?: ElementRef<HTMLIFrameElement>;
    private readonly sanitizer = inject(DomSanitizer);
    private player?: VkPlayer;
    private pendingSeek: number | null = null;
    private inAd = false;
    private started = false;
    private disposed = false;
    private timer?: number;
    url?: SafeResourceUrl;
    readonly note = signal('');
    readonly ready = signal(false);

    currentSecond(): number | null {
        if (!this.player || !this.ready() || this.inAd) return null;
        const time = this.player.getCurrentTime();
        return Number.isFinite(time) && time >= 0 ? Math.floor(time) : null;
    }

    playAt(second: number) {
        if (this.broadcast || !Number.isFinite(second)) return;
        this.pendingSeek = Math.max(0, second);
        if (!this.player || !this.ready() || this.inAd) return;
        this.applySeek();
        this.player.play();
    }

    // The VK player can ignore seeks before the first media frame is ready.
    private applySeek() {
        if (
            this.pendingSeek === null ||
            !this.started ||
            !this.player ||
            this.inAd
        )
            return;
        const target = this.pendingSeek;
        this.pendingSeek = null;
        this.player.seek(target);
    }

    toggleSound() {
        const player = this.player;
        if (!player || !this.ready()) return;
        if (player.isMuted()) player.unmute();
        else player.mute();
        this.muteChange.emit(player.isMuted());
    }

    ngOnInit() {
        const source = trustedVkEmbed(this.video.embedUrl);
        if (!source) {
            this.note.set('Некорректная ссылка ВК');
            return;
        }
        const url = new URL(source);
        url.searchParams.set('js_api', '1');
        if (this.broadcast && this.muted) url.searchParams.set('muted', '1');
        this.url = this.sanitizer.bypassSecurityTrustResourceUrl(url.href);
        if (this.broadcast && this.muted && !this.compact)
            this.note.set(
                'Эфир запускается без звука. Звук можно включить в плеере.',
            );
    }
    async ngAfterViewInit() {
        if (!this.frame) return;
        this.timer = window.setTimeout(
            () =>
                this.note.set(
                    'Если видео не началось, нажмите ▶ в плеере или откройте запись в ВК.',
                ),
            12000,
        );
        try {
            const factory = await loadVk();
            if (this.disposed) return;
            const player = (this.player = factory(this.frame.nativeElement));
            let aligned = false,
                originalDuration = 0,
                stopped = false;
            const align = () => {
                if (this.broadcast && !this.video.isLive) {
                    const position = this.offset;
                    if (position > 1 && position < player.getDuration() - 1)
                        player.seek(position);
                }
            };
            const end = () => {
                if (stopped || this.disposed) return;
                stopped = true;
                clearTimeout(this.timer);
                this.note.set('Запись завершилась или недоступна.');
                this.unavailable.emit();
            };
            let initialId: string | number | undefined;
            player.on('inited', (data) => {
                const d = player.getDuration();
                if (
                    !this.inAd &&
                    initialId &&
                    data?.videoId &&
                    initialId !== data.videoId
                ) {
                    end();
                    return;
                }
                if (!this.inAd) initialId ??= data?.videoId;
                if (
                    originalDuration &&
                    d &&
                    !this.inAd &&
                    Math.abs(originalDuration - d) > 3
                ) {
                    end();
                    return;
                }
                if (d && !this.inAd) {
                    originalDuration = d;
                    this.duration.emit(Math.round(d));
                }
                if (this.broadcast) {
                    if (this.muted) player.mute();
                    else player.unmute();
                }
                this.ready.set(true);
                player.play();
                // VK can restore the saved volume as it handles play().
                if (this.broadcast && this.muted) player.mute();
            });
            player.on('volumechange', () => {
                if (
                    this.broadcast &&
                    !aligned &&
                    this.muted &&
                    !player.isMuted()
                ) {
                    player.mute();
                    return;
                }
                if (this.broadcast && !this.inAd)
                    this.muteChange.emit(player.isMuted());
            });
            player.on('adStarted', () => {
                this.inAd = true;
            });
            player.on('adCompleted', () => {
                this.inAd = false;
                aligned = false;
            });
            player.on('timeupdate', () => {
                if (this.disposed || stopped || this.inAd) return;
                if (player.getCurrentTime() > 0) {
                    this.started = true;
                    this.applySeek();
                    clearTimeout(this.timer);
                    this.note.set('');
                }
                if (
                    aligned ||
                    !player.getDuration() ||
                    player.getCurrentTime() <= 0
                )
                    return;
                aligned = true;
                this.duration.emit(Math.round(player.getDuration()));
                align();
            });
            player.on('autoplaySoundProhibited', () => {
                if (this.broadcast && !player.isMuted()) {
                    player.mute();
                    this.muteChange.emit(true);
                    player.play();
                }
                // A sound restriction can arrive even after muted playback began.
                // Keep the startup timeout as the fallback for a stalled broadcast.
                if (!this.broadcast && !aligned)
                    this.note.set(
                        'Браузер ограничил автозапуск. Нажмите ▶ в плеере ВК.',
                    );
            });
            player.on('error', end);
            player.on('ended', end);
        } catch {
            if (!this.disposed) {
                clearTimeout(this.timer);
                this.note.set(
                    'Автоматическое управление недоступно. Запустите видео в плеере ВК.',
                );
            }
        }
    }
    ngOnDestroy() {
        this.disposed = true;
        clearTimeout(this.timer);
        this.player?.destroy();
    }
}
