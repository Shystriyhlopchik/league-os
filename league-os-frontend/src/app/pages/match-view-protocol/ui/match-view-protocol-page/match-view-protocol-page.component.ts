import { DatePipe, DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
    Component,
    computed,
    DestroyRef,
    effect,
    ElementRef,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { matchRoundLabel } from '../../../../entities/match/model/match-round-label';
import {
    MatchProtocolPlayer,
    MatchProtocolTeam,
} from '../../../../entities/match/model/match-protocol.types';
import { cardTier } from '../../../../entities/player-card/model/card-tier';
import { MatchViewProtocolStore } from '../../model/match-view-protocol.store';
import { MatchPlayerComponent } from '../../../../entities/video/match-player.component';
import {
    arrangeMarkers,
    eventIcon,
    eventTime,
    eventTitle,
    Moment,
    protocolTimeline,
} from '../../model/protocol-timeline';

const positions: Record<string, string> = {
    goalkeeper: 'Вратарь',
    defender: 'Защитник',
    winger: 'Вингер',
    midfielder: 'Полузащитник',
    forward: 'Нападающий',
};

@Component({
    selector: 'app-match-view-protocol-page',
    imports: [DatePipe, NgTemplateOutlet, RouterLink, MatchPlayerComponent],
    providers: [MatchViewProtocolStore],
    templateUrl: './match-view-protocol-page.component.html',
    styleUrls: ['./match-view-protocol-page.component.scss', './timeline.scss'],
})
export class MatchViewProtocolPageComponent {
    private readonly route = inject(ActivatedRoute);
    readonly store = inject(MatchViewProtocolStore);
    readonly title = eventTitle;
    readonly time = eventTime;
    readonly icon = eventIcon;
    readonly round = matchRoundLabel;
    readonly statuses = {
        scheduled: 'Матч запланирован',
        live: 'Матч идёт',
        finished: 'Матч завершён',
        cancelled: 'Матч отменён',
    };
    readonly mobile = signal(false);
    readonly chosenSide = signal<number | null>(null);
    readonly activeSide = computed(
        () =>
            this.chosenSide() ??
            (!this.store.rosters().home.length &&
            this.store.rosters().away.length
                ? 1
                : 0),
    );
    private readonly tab = signal<'events' | 'rosters' | null>(null);
    readonly activeTab = computed(
        () =>
            this.tab() ??
            (!this.store.events().length && this.store.players().size
                ? 'rosters'
                : 'events'),
    );
    readonly teams = computed(() => {
        const match = this.store.match();
        if (!match) return [];
        const cards = this.store.ratings()?.cards;
        return [match.homeTeam, match.awayTeam].map((team, index) => ({
            team,
            players: (index
                ? this.store.rosters().away
                : this.store.rosters().home
            ).map((player) => {
                const card = cards?.get(player.id);
                const ovr = card?.ratings.ovr ?? null;
                return {
                    player,
                    ovr,
                    tier: ovr == null ? 'none' : cardTier(ovr),
                    position:
                        positions[player.position ?? ''] ||
                        card?.positionName ||
                        'Амплуа не указано',
                };
            }),
        }));
    });

    readonly timeline = computed(() =>
        protocolTimeline(
            this.store.events(),
            this.store.match()?.awayTeam.id ?? -1,
            this.store.match()?.durationMinutes,
        ),
    );
    private readonly rail = viewChild<ElementRef<HTMLElement>>('rail');
    private readonly railWidth = signal(260);
    readonly layout = computed(() =>
        arrangeMarkers(this.timeline().moments, this.railWidth()),
    );
    readonly selected = signal<Moment | null>(null);
    readonly playing = signal(false);
    readonly progress = computed(() => {
        if (this.selected()) return this.selected()!.percent;
        if (this.store.match()?.status === 'finished') return 100;
        return this.timeline().moments.at(-1)?.percent ?? 0;
    });
    private timer?: ReturnType<typeof setInterval>;

    constructor() {
        effect((onCleanup) => {
            const rail = this.rail()?.nativeElement;
            if (!rail || typeof ResizeObserver === 'undefined') return;
            const observer = new ResizeObserver((entries) =>
                this.railWidth.set(entries[0].contentRect.width),
            );
            observer.observe(rail);
            onCleanup(() => observer.disconnect());
        });
        const viewport =
            inject(DOCUMENT).defaultView?.matchMedia('(max-width: 780px)');
        if (viewport) {
            const updateLayout = () => {
                this.mobile.set(viewport.matches);
                if (viewport.matches && this.selected())
                    this.selectTab('events');
            };
            updateLayout();
            viewport.addEventListener('change', updateLayout);
            inject(DestroyRef).onDestroy(() =>
                viewport.removeEventListener('change', updateLayout),
            );
        }
        this.route.paramMap
            .pipe(takeUntilDestroyed())
            .subscribe(() => this.reload());
        inject(DestroyRef).onDestroy(() => this.stop());
    }

    reload() {
        this.chosenSide.set(null);
        this.selectTab(null);
        this.store.load(this.route.snapshot.paramMap.get('matchId')!);
    }

    selectTab(tab: 'events' | 'rosters' | null) {
        this.stop();
        this.tab.set(tab);
        this.selected.set(null);
    }

    selectMoment(moment: Moment) {
        const toggle = this.selected()?.id === moment.id;
        this.selectTab('events');
        if (!toggle) this.selected.set(moment);
    }

    toggleReplay() {
        if (this.playing()) return this.stop();
        const moments = this.timeline().moments;
        if (!moments.length) return;
        this.tab.set('events');
        let index = moments.findIndex(
            (moment) => moment.id === this.selected()?.id,
        );
        if (index < 0 || index === moments.length - 1) index = 0;
        this.playing.set(true);
        this.selected.set(moments[index]);
        this.timer = setInterval(() => {
            if (++index >= moments.length) {
                this.stop();
                this.selected.set(null);
            } else this.selected.set(moments[index]);
        }, 2600);
    }

    protected stop() {
        clearInterval(this.timer);
        this.playing.set(false);
    }

    name(player: MatchProtocolPlayer) {
        return [player.lastName, player.firstName, player.middleName]
            .filter(Boolean)
            .join(' ');
    }

    photo(id: number) {
        return this.image(
            this.store.players().get(id)?.photoUrl ||
                this.store.ratings()?.cards.get(id)?.photoUrl,
        );
    }

    image(path?: string | null) {
        return path && !/^(?:https?:\/\/|\/)/i.test(path) ? '/' + path : path;
    }

    initials(team: MatchProtocolTeam) {
        const words = team.name.trim().split(/\s+/);
        return (
            words.length > 1 ? words[0][0] + words[1][0] : team.name.slice(0, 2)
        ).toUpperCase();
    }
}
