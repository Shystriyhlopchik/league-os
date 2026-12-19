import { DatePipe } from '@angular/common';
import {
    AfterViewInit,
    Component,
    computed,
    ElementRef,
    inject,
    OnDestroy,
    OnInit,
    signal,
    viewChild,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { PlayerCardsApi } from '../../../../entities/player-card/api/player-cards.api';
import {
    PlayerCard,
    PlayerCardPosition,
} from '../../../../entities/player-card/model/player-card.types';
import { MatchRegistrationDetailStore } from '../../model/match-registration-detail.store';
import { NotificationService } from '../../../../shared/ui/notification';
import { MatchRegistrationsStore } from '../../model/match-registrations.store';
import {
    rosterPlayer,
    searchKey,
    RosterPlayer,
} from '../../model/roster-player';
import { RosterPlayerComponent } from '../roster-player/roster-player.component';
import { RosterProgressComponent } from '../roster-progress/roster-progress.component';
import { statuses } from '../../model/registration-board';

type Position = 'all' | PlayerCardPosition;
const filters: { id: Position; label: string }[] = [
    { id: 'all', label: 'Все' },
    { id: 'GK', label: 'Вратари' },
    { id: 'DF', label: 'Защитники' },
    { id: 'MF', label: 'Полузащитники' },
    { id: 'FW', label: 'Нападающие' },
];

@Component({
    selector: 'app-roster-picker',
    imports: [DatePipe, RosterPlayerComponent, RosterProgressComponent],
    templateUrl: './roster-picker.component.html',
    styleUrl: './roster-picker.component.scss',
    // A modal dialog covers the global toast host. Show its feedback in the footer.
    providers: [MatchRegistrationDetailStore, NotificationService],
})
export class RosterPickerComponent implements OnInit, AfterViewInit, OnDestroy {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly board = inject(MatchRegistrationsStore);
    private readonly api = inject(PlayerCardsApi);
    private readonly panel =
        viewChild.required<ElementRef<HTMLDialogElement>>('panel');
    readonly store = inject(MatchRegistrationDetailStore);
    private readonly notifications = inject(NotificationService);
    readonly message = computed(() => this.notifications.visible()[0]?.title);
    readonly matchId = Number(this.route.snapshot.paramMap.get('matchId'));
    readonly teamId = Number(this.route.snapshot.paramMap.get('teamId'));
    readonly query = signal('');
    readonly position = signal<Position>('all');
    readonly selectedOnly = signal(false);
    readonly busy = computed(
        () => this.store.isSaving() || this.store.isApproving(),
    );
    readonly min = computed(
        () => this.store.registration()?.minimumPlayers ?? 5,
    );
    readonly max = computed(
        () => this.store.registration()?.maximumPlayers ?? 12,
    );
    readonly state = computed(() => {
        const r = this.store.registration();
        return r?.isApproved
            ? 'approved'
            : r?.isSubmitted
              ? 'submitted'
              : r?.reviewComment
                ? 'returned'
                : r?.players.some((p) => p.isSelected)
                  ? 'draft'
                  : 'new';
    });
    readonly statuses = statuses;
    // Ratings are optional. A failure here must never prevent submitting a roster.
    private readonly tournament = computed(
        () => this.store.registration()?.match.tournamentId,
    );
    readonly cards = toSignal(
        toObservable(this.tournament).pipe(
            distinctUntilChanged(),
            switchMap((id) =>
                id
                    ? this.api.getTournamentCards(id).pipe(
                          map(
                              (data) =>
                                  new Map<number, PlayerCard>(
                                      data.players.map((card) => [
                                          card.playerId,
                                          card,
                                      ]),
                                  ),
                          ),
                          catchError(() => of(null)),
                      )
                    : of(undefined),
            ),
        ),
    );
    readonly players = computed(() => {
        const cards = this.cards();
        return (this.store.registration()?.players ?? []).map((p) =>
            rosterPlayer(p, cards?.get(p.id)),
        );
    });
    readonly blocked = computed(() =>
        this.players().filter(
            (p) => p.blocked && this.store.selectedIds().has(p.id),
        ),
    );
    readonly canSave = computed(() => {
        const count = this.store.selectedCount();
        return (
            !this.busy() &&
            this.state() !== 'approved' &&
            !this.blocked().length &&
            count >= this.min() &&
            count <= this.max()
        );
    });
    readonly matching = computed(() => {
        const q = searchKey(this.query());
        return this.players().filter(
            (p) =>
                (!this.selectedOnly() || this.store.selectedIds().has(p.id)) &&
                p.search.includes(q),
        );
    });
    readonly positions = computed(() =>
        filters.map((f) => ({
            ...f,
            count: this.matching().filter(
                (p) => f.id === 'all' || p.position === f.id,
            ).length,
        })),
    );
    readonly visible = computed(() =>
        this.matching().filter(
            (p) => this.position() === 'all' || p.position === this.position(),
        ),
    );

    ngOnInit() {
        this.load();
    }
    load() {
        this.store.load(this.matchId, this.teamId);
    }
    ngAfterViewInit() {
        this.panel().nativeElement.showModal();
    }
    ngOnDestroy() {
        this.panel().nativeElement.close();
    }
    canLeave() {
        return (
            !this.busy() &&
            (!this.store.isDirty() ||
                window.confirm('Выйти без сохранения изменений состава?'))
        );
    }
    onPanelClick(event: MouseEvent): void {
        const panel = this.panel().nativeElement;
        if (
            event.target === panel &&
            event.clientX < panel.getBoundingClientRect().left
        ) {
            this.close();
        }
    }
    close() {
        this.router.navigate(['/dashboard/match-registrations'], {
            replaceUrl: true,
        });
    }
    reset() {
        this.query.set('');
        this.position.set('all');
        this.selectedOnly.set(false);
    }
    disabled(player: RosterPlayer) {
        return (
            this.busy() ||
            this.state() === 'approved' ||
            (!this.store.selectedIds().has(player.id) &&
                (player.blocked || this.store.selectedCount() >= this.max()))
        );
    }
    change(player: RosterPlayer, checked: boolean) {
        if (this.disabled(player)) return;
        this.notifications.clear();
        this.store.toggle(player.id, checked);
    }
    save(send: boolean) {
        if (!this.canSave()) return;
        this.notifications.clear();
        const refresh = () => this.board.loadMatches();
        if (send) {
            if (!this.store.registration()?.isSubmitted)
                this.store.approve(this.matchId, this.teamId, refresh);
        } else
            this.store.save(this.matchId, this.teamId, false, false, refresh);
    }
}
