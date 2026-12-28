import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    signal,
} from '@angular/core';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { ChannelStore } from '../../entities/video/channel.store';
import { TvPlayback } from '../../entities/video/tv-playback.service';
import { clock, runtime } from '../../entities/video/tv-schedule';
import { VkBroadcastComponent } from '../../entities/video/vk-broadcast.component';
import { PublicVideo } from '../../entities/video/video.api';
import { trustedVkEmbed } from '../../entities/video/video-player.component';

@Component({
    selector: 'app-tv',
    imports: [RouterLink, VkBroadcastComponent],
    templateUrl: './tv.component.html',
    styleUrl: './tv.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvComponent {
    readonly channel = inject(ChannelStore);
    readonly tv = inject(TvPlayback);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
    readonly library = computed(() => this.params().get('view') === 'library');
    readonly community = this.tv.communityId;
    readonly selected = computed(() => this.params().get('video'));
    readonly match = computed(() => this.params().get('match'));
    readonly video = computed(() =>
        this.selected()
            ? this.channel.items().find((i) => String(i.id) === this.selected())
            : this.channel.current()?.video,
    );
    readonly stopped = signal('');
    readonly key = computed(() => {
        if (!this.selected()) return this.channel.slotKey();
        const video = this.video();
        return video ? [video.id, video.embedUrl, 'vod'].join('/') : '';
    });
    readonly search = signal('');
    readonly category = signal('');
    readonly categories = computed(() =>
        Array.from(
            new Set(this.channel.items().map((v) => v.category || 'Запись')),
        ),
    );
    readonly filtered = computed(() =>
        this.channel
            .items()
            .filter(
                (v) =>
                    (!this.match() || String(v.matchId) === this.match()) &&
                    (!this.category() ||
                        (v.category || 'Запись') === this.category()) &&
                    v.title
                        .toLowerCase()
                        .includes(this.search().trim().toLowerCase()),
            ),
    );
    readonly clock = clock;
    readonly runtime = runtime;
    readonly copied = signal('');
    readonly progress = this.channel.progress;
    readonly vk = computed(() => {
        const embed = trustedVkEmbed(this.video()?.embedUrl ?? '');
        if (!embed) return '';
        const params = new URL(embed).searchParams;
        return (
            'https://vkvideo.ru/video' +
            params.get('oid') +
            '_' +
            params.get('id')
        );
    });
    date(epoch: number) {
        return new Date(epoch).toLocaleDateString('ru-RU', {
            timeZone: 'Europe/Moscow',
            day: 'numeric',
            month: 'short',
        });
    }
    play(video?: PublicVideo) {
        this.stopped.set('');
        if (!video) {
            this.tv.open();
            if (!this.selected()) return;
        }
        void this.router.navigate(['/tv'], {
            queryParams: {
                communityId: this.community(),
                ...(video ? { video: video.id } : { watch: 1 }),
            },
        });
        window.scrollTo({ top: 0 });
    }
    async share() {
        const link = new URL(location.href);
        link.search = this.selected() ? '?video=' + this.selected() : '';
        if (this.community())
            link.searchParams.set('communityId', String(this.community()));
        try {
            await navigator.clipboard.writeText(link.href);
            this.copied.set('Ссылка скопирована');
        } catch {
            this.copied.set(link.href);
        }
        setTimeout(() => this.copied.set(''), 4000);
    }
}
