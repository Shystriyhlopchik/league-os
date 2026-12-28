import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    Injectable,
    input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { VideoApi } from './video.api';

@Injectable()
export class MatchVideoIndex {
    readonly ids = toSignal(
        inject(VideoApi)
            .channel()
            .pipe(
                map((data) => new Set(data.items.map((item) => item.matchId))),
                catchError(() => of(new Set<number>())),
            ),
    );
}
@Component({
    selector: 'app-match-videos',
    imports: [RouterLink],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `@if (hasVideos()) {
        <a
            routerLink="/tv"
            [queryParams]="{ view: 'library', match: matchId() }"
            >▶ ДЛ ТВ · Видео матча</a
        >
    }`,
    styles: `
        :host:empty {
            display: none;
        }
        a {
            display: inline-block;
            color: var(--brand-accent);
            background: var(--brand-asphalt);
            font: 800 14px var(--brand-body-font);
            padding: 12px 16px;
            text-decoration: none;
        }
        a:hover {
            text-decoration: underline;
        }
    `,
})
export class MatchVideosComponent {
    readonly matchId = input.required<number>();
    private index = inject(MatchVideoIndex);
    readonly hasVideos = computed(() => this.index.ids()?.has(this.matchId()));
}
