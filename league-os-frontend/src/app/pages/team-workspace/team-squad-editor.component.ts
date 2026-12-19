import { ConfirmDialogService, NotificationService } from '../../shared/ui/notification';
import {
    Component,
    computed,
    ElementRef,
    afterNextRender,
    Injector,
    DestroyRef,
    inject,
    input,
    OnChanges,
    output,
    signal,
    ViewChild,
    viewChildren,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, firstValueFrom, map, of, startWith, Subject, switchMap } from 'rxjs';
import { PlayerCardsApi } from '../../entities/player-card/api/player-cards.api';
import { cardTier } from '../../entities/player-card/model/card-tier';
import {
    PlayerCandidate,
    SquadPlayer,
    TournamentApplicationApi,
} from '../../entities/tournament-application/tournament-application.api';
import { PlayerProfileEditorComponent } from '../../shared/ui/player-profile-editor/player-profile-editor.component';

export const SQUAD_LIMIT = 12;

const positions: Record<string, string> = {
    goalkeeper: 'Вратарь',
    defender: 'Защитник',
    winger: 'Вингер',
    midfielder: 'Полузащитник',
    forward: 'Нападающий',
};

function normalize(text: string) {
    return text.toLowerCase().replace(/ё/g, 'е').replace(/№/g, '').trim();
}

@Component({
    selector: 'app-team-squad-editor',
    imports: [FormsModule, PlayerProfileEditorComponent],
    templateUrl: './team-squad-editor.component.html',
    styleUrls: ['./team-controls.scss', './team-squad-editor.component.scss'],
})
export class TeamSquadEditorComponent implements OnChanges {
    private readonly notifications = inject(NotificationService);
    private readonly confirmation = inject(ConfirmDialogService);
    @ViewChild(PlayerProfileEditorComponent) profileEditor?: PlayerProfileEditorComponent;
    readonly profilePlayer = signal<SquadPlayer | null>(null);
    readonly profileBusy = signal(false);
    readonly communityId = input.required<number>();
    readonly teamId = input.required<number>();
    readonly rosterChanged = output<SquadPlayer[]>();
    readonly busyChanged = output<boolean>();
    private readonly api = inject(TournamentApplicationApi);
    private destroyed = false;
    readonly roster = signal<SquadPlayer[]>([]);
    readonly squadLimit = SQUAD_LIMIT;
    readonly query = signal('');
    private readonly cardsApi = inject(PlayerCardsApi);
    private readonly loadCards = new Subject<void>();
    // Ratings load independently so an unavailable tournament never blocks roster edits.
    readonly ratings = toSignal(
        this.loadCards.pipe(
            switchMap(() => this.api.ratingTournament(this.communityId(), this.teamId()).pipe(
                switchMap(({ tournamentId }) => tournamentId == null
                    ? of(null)
                    : this.cardsApi.getTournamentCards(tournamentId)),
                map(data => data && {
                    tournament: data.tournamentName,
                    cards: new Map(data.players.map(card => [card.playerId, card])),
                }),
                catchError(() => of(null)),
                startWith(undefined),
            )),
        ),
    );
    private readonly rows = computed(() =>
        this.roster().map(link => {
            const player = link.player;
            const position = positions[player.position ?? ''] || '';
            const name = [player.lastName, player.firstName, player.middleName].filter(Boolean).join(' ');
            const card = this.ratings()?.cards.get(link.playerId);
            const ovr = card?.ratings.ovr ?? null;
            const photo = player.photoUrl || card?.photoUrl;
            return {
                link, name, position, ovr,
                tier: ovr == null ? 'none' : cardTier(ovr),
                photo: photo && !/^(?:https?:\/\/|\/)/i.test(photo) ? '/' + photo : photo,
                initials: (player.firstName[0] ?? '') + (player.lastName[0] ?? ''),
                search: normalize([name, link.isCaptain ? 'капитан' : ''].join(' ')),
            };
        }),
    );
    readonly visibleRoster = computed(() => {
        const words = normalize(this.query()).split(/\s+/);
        return this.rows().filter(row => words.every(word => /^\d+$/.test(word)
            ? Number(word) === row.link.shirtNumber
            : row.search.includes(word) || normalize(row.position).startsWith(word)));
    });
    private readonly injector = inject(Injector);
    @ViewChild('panel') panel?: ElementRef<HTMLElement>;
    private readonly playerButtons = viewChildren<ElementRef<HTMLButtonElement>>('playerButton');

    returnToRoster(link: SquadPlayer) {
        this.profilePlayer.set(null);
        afterNextRender(() => {
            const index = this.visibleRoster().findIndex(row => row.link.id === link.id);
            this.playerButtons()[index]?.nativeElement.focus();
        }, { injector: this.injector });
    }

    private focusPanel() {
        afterNextRender(() => this.panel?.nativeElement.focus(), { injector: this.injector });
    }
    readonly candidates = signal<PlayerCandidate[]>([]);
    readonly busy = signal(false);
    readonly loaded = signal(false);
    readonly error = signal('');
    readonly showAdd = signal(false);
    readonly showNew = signal(false);
    readonly searched = signal(false);
    readonly editingPlayer = signal<SquadPlayer | null>(null);
    search = '';
    shirtNumber = 1;
    editNumber = 1;
    editCaptain = false;
    newPlayer = this.emptyPlayer();
    constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.destroyed = true;
        });
    }
    private emptyPlayer() {
        return {
            firstName: '',
            lastName: '',
            middleName: '',
            birthDate: '',
            shirtNumber: 1,
            isCaptain: false,
        };
    }
    ngOnChanges() {
        this.query.set('');
        this.editingPlayer.set(null);
        this.resetAdd();
        this.profilePlayer.set(null);
        this.roster.set([]);
        this.loaded.set(false);
        this.loadCards.next();
        // The parent receives loading state after the initial change detection pass.
        void Promise.resolve().then(() => {
            if (!this.destroyed) void this.reload();
        });
    }
    private async refresh() {
        const c = this.communityId(),
            t = this.teamId();
        const roster = await firstValueFrom(this.api.roster(c, t));
        if (
            !this.destroyed &&
            c === this.communityId() &&
            t === this.teamId()
        ) {
            this.roster.set(roster);
            if (roster.length < 2) this.query.set('');
            this.loaded.set(true);
            this.rosterChanged.emit(roster);
        }
    }
    reload() {
        return this.run(() => this.refresh());
    }
    hasUnsavedChanges() {
        const edit = this.editingPlayer();
        return (
            !!this.profileEditor?.hasUnsavedChanges() ||
            !!(
                edit &&
                (Number(this.editNumber) !== edit.shirtNumber ||
                    this.editCaptain !== edit.isCaptain)
            ) ||
            (this.showNew() &&
                !!(
                    this.newPlayer.firstName.trim() ||
                    this.newPlayer.lastName.trim() ||
                    this.newPlayer.middleName.trim() ||
                    this.newPlayer.birthDate
                ))
        );
    }
    async startAdd() {
        if (this.busy() || !this.loaded() || this.roster().length >= SQUAD_LIMIT) return;
        if (!(await this.closeProfile())) return;
        if (!(await this.cancelEdit())) return;
        this.resetAdd();
        this.shirtNumber =
            Array.from({ length: 99 }, (_, i) => i + 1).find(
                (n) => !this.roster().some((p) => p.shirtNumber === n),
            ) || 1;
        this.newPlayer.shirtNumber = this.shirtNumber;
        this.query.set('');
        this.showAdd.set(true);
        this.focusPanel();
    }
    async closeAdd() {
        if (
            this.hasUnsavedChanges() &&
            !(await this.confirmation.confirm(
                 'Закрыть добавление игрока без сохранения введённых данных?',
                 'Закрыть без сохранения', true,
             ))
        )
            return;
        this.resetAdd();
    }
    private resetAdd() {
        this.showAdd.set(false);
        this.showNew.set(false);
        this.searched.set(false);
        this.candidates.set([]);
        this.search = '';
        this.newPlayer = this.emptyPlayer();
    }
    searchPlayers() {
        return this.run(async () => {
            this.searched.set(false);
            this.candidates.set(
                await firstValueFrom(
                    this.api.search(
                        this.communityId(),
                        this.teamId(),
                        this.search,
                    ),
                ),
            );
            this.searched.set(true);
        });
    }
    add(playerId: number) {
        return this.run(async () => {
            const result = await firstValueFrom(
                this.api.add(
                    this.communityId(),
                    this.teamId(),
                    playerId,
                    Number(this.shirtNumber),
                ),
            );
            this.resetAdd();
            await this.refresh();
            this.notifications.success(
                result.transferRequested
                    ? 'Запрос перехода отправлен администратору. До подтверждения игрок остаётся в прежней команде.'
                    : 'Игрок добавлен в текущий состав.',
            );
        });
    }
    async remove(link: SquadPlayer) {
        if (
            this.busy() ||
            !(await this.confirmation.confirm(
                 `Исключить ${link.player.lastName} ${link.player.firstName} из текущего состава? Игрок станет свободным агентом в этом сообществе. Утверждённые заявки турниров и протоколы не изменятся.`,
                 'Исключить', true,
             ))
        )
            return;
        return this.run(async () => {
            await firstValueFrom(
                this.api.remove(this.communityId(), this.teamId(), link.id),
            );
            if (this.editingPlayer()?.id === link.id)
                this.editingPlayer.set(null);
            await this.refresh();
            this.notifications.success('Игрок исключён', { detail: 'Утверждённые заявки турниров и протоколы не изменены.' });
        });
    }
    async startEdit(link: SquadPlayer) {
        if (this.busy() || !(await this.cancelEdit())) return;
        if (!(await this.closeProfile())) return;
        if (this.showAdd()) {
            if (
                this.hasUnsavedChanges() &&
                !(await this.confirmation.confirm('Закрыть добавление игрока без сохранения?', 'Закрыть без сохранения', true))
            )
                return;
            this.resetAdd();
        }
        this.editNumber = link.shirtNumber ?? 1;
        this.editCaptain = link.isCaptain;
        this.editingPlayer.set(link);
    }
    async cancelEdit() {
        const edit = this.editingPlayer();
        if (
            edit &&
            this.hasUnsavedChanges() &&
            !(await this.confirmation.confirm(
                 'Отменить изменения номера и отметки капитана?',
                 'Сбросить изменения', true,
             ))
        )
            return false;
        this.editingPlayer.set(null);
        return true;
    }
    update(
        link: SquadPlayer,
        isCaptain: boolean,
        shirtNumber = link.shirtNumber,
    ) {
        return this.run(async () => {
            await firstValueFrom(
                this.api.updatePlayer(this.teamId(), link.id, {
                    isCaptain,
                    shirtNumber: Number(shirtNumber),
                }),
            );
            this.editingPlayer.set(null);
            await this.refresh();
            this.notifications.success('Номер и отметка капитана сохранены', { detail: 'Игровой капитан не получает права управления автоматически.' });
        });
    }
    create() {
        return this.run(async () => {
            await firstValueFrom(
                this.api.createPlayer(this.teamId(), this.newPlayer),
            );
            this.resetAdd();
            await this.refresh();
            this.notifications.success('Игрок создан и добавлен в текущий состав', { detail: 'Для участия в турнире выберите его в заявочном листе.' });
        });
    }
    async openProfile(link: SquadPlayer) {
        if (this.busy() || this.profileBusy() || !(await this.cancelEdit()) || !(await this.closeProfile())) return;
        if (this.showAdd()) {
            if (this.hasUnsavedChanges() && !(await this.confirmation.confirm('Закрыть добавление игрока без сохранения?', 'Закрыть без сохранения', true))) return;
            this.resetAdd();
        }
        this.profilePlayer.set(link);
        this.focusPanel();
    }
    async closeProfile() {
        if (this.profileBusy()) return false;
        if (this.profileEditor?.hasUnsavedChanges() && !(await this.confirmation.confirm(
                                                            'Закрыть профиль без сохранения введённых изменений?',
                                                            'Закрыть без сохранения', true,
                                                        ))) return false;
        this.profilePlayer.set(null);
        return true;
    }
    onProfileBusy(value: boolean) {
        this.profileBusy.set(value);
        this.busyChanged.emit(value || this.busy());
    }
    private async run(action: () => Promise<void>) {
        if (this.busy() || this.destroyed) return;
        this.busy.set(true);
        this.busyChanged.emit(true);
        this.error.set('');
        try {
            await action();
        } catch (error) {
            const message = (
                error as { error?: { message?: string | string[] } }
            ).error?.message;
            this.error.set(
                Array.isArray(message)
                    ? message.join('. ')
                    : message || 'Не удалось изменить состав',
            );
        } finally {
            this.busy.set(false);
            if (!this.destroyed) this.busyChanged.emit(false);
        }
    }
}
