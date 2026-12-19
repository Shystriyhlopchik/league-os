import { ConfirmDialogService, NotificationService } from '../../shared/ui/notification';
import { DatePipe } from '@angular/common';
import { Component, inject, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatchRosterCheckStore } from '../../entities/match-roster/model/match-roster-check.store';
import {
    ManualMatchEvent,
    CreateManualMatchEvent,
    MatchRosterApi,
} from '../../entities/match-roster/api/match-roster.api';
import { EventEditorComponent, scoringTypes } from './event-editor.component';
import { EventIconComponent, eventLabels } from './event-icon.component';

@Component({
    selector: 'app-match-result-teams',
    imports: [DatePipe, FormsModule, EventEditorComponent, EventIconComponent],
    templateUrl: './match-result-teams.component.html',
    styleUrl: './match-result-teams.component.scss',
})
export class MatchResultTeamsComponent {
    private readonly notifications = inject(NotificationService);
    private readonly confirmation = inject(ConfirmDialogService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    readonly store = inject(MatchRosterCheckStore);
    private readonly rosterApi = inject(MatchRosterApi);
    readonly matchId = Number(this.route.snapshot.paramMap.get('matchId'));
    readonly isCorrectionMode = this.router.url.startsWith(
        '/dashboard/editing-protocol/',
    );
    readonly pageTitle = this.isCorrectionMode
        ? 'Редактирование протокола'
        : 'Протокол матча';
    events: ManualMatchEvent[] = [];
    isLoadingEvents = false;
    eventsLoadFailed = false;
    refreshingEvents = false;
    refreshFailed = false;
    @ViewChild(EventEditorComponent) private editor?: EventEditorComponent;
    isSavingEvent = false;
    saveError = '';
    deletingEventId: number | null = null;
    isSigningProtocol = false;
    isTechnicalLossFormVisible = false;
    selectedTechnicalLoserTeamId: number | null = null;
    technicalResultReason = '';
    isSavingTechnicalLoss = false;
    technicalResultError = '';
    isPenaltyShootoutFormVisible = false;
    homePenaltyScore: number | null = null;
    awayPenaltyScore: number | null = null;
    homePenaltyKicksTaken: number | null = null;
    awayPenaltyKicksTaken: number | null = null;
    penaltyShootoutError = '';
    extraHomeScore = 0;
    extraAwayScore = 0;
    eventError = '';
    private pendingEvent?: { fingerprint: string; id: string };

    readonly eventLabels = eventLabels;
    readonly scoringTypes = scoringTypes;

    get scoreLocked(): boolean {
        const resolution = this.store.data()?.match.resolutionType;
        return this.isCorrectionMode && !!resolution && resolution !== 'regular_time';
    }

    get busy(): boolean {
        return this.refreshingEvents || this.isSavingEvent || this.deletingEventId !== null ||
            this.isSigningProtocol || this.isSavingTechnicalLoss;
    }

    constructor() {
        this.store.load(this.matchId);
        this.loadEvents();
    }

    goBack(): void {
        this.router.navigate([
            this.isCorrectionMode
                ? '/dashboard/editing-protocol'
                : '/dashboard/match-results',
        ]);
    }

    openTeam(teamId: number): void {
        this.router.navigate([
            this.isCorrectionMode
                ? '/dashboard/editing-protocol'
                : '/dashboard/match-results',
            this.matchId,
            'teams',
            teamId,
        ]);
    }

    addEvent(dto: CreateManualMatchEvent): void {
        if (this.busy) return;
        this.isSavingEvent = true;
        this.saveError = '';
        this.eventError = '';
        const fingerprint = JSON.stringify(dto);
        if (this.pendingEvent?.fingerprint !== fingerprint)
            this.pendingEvent = { fingerprint, id: crypto.randomUUID() };
        const requestDto = { ...dto, clientEventId: this.pendingEvent.id };
        const request = this.isCorrectionMode
            ? this.rosterApi.createFinishedMatchEvent(this.matchId, requestDto)
            : this.rosterApi.createManualEvent(this.matchId, requestDto);

        request.subscribe({
            next: (event) => {
                this.notifications.success('Событие сохранено');
                this.pendingEvent = undefined;
                this.events = [...this.events.filter((item) => item.id !== event.id), event].sort(
                    (a, b) => a.half - b.half || a.minute - b.minute,
                );
                this.isSavingEvent = false;
                this.resetPenaltyShootoutForm();
                this.editor?.resetAfterSave();
                if (this.isCorrectionMode) this.store.load(this.matchId);
                this.loadEvents(true);
            },
            error: (error) => {
                this.saveError =
                    error?.error?.message || 'Не удалось сохранить событие. Повторите попытку.';
                this.isSavingEvent = false;
            },
        });
    }

    async deleteEvent(event: ManualMatchEvent): Promise<void> {
        if (
            !this.canEditProtocol ||
            this.busy ||
            !(await this.confirmation.confirm(
                 `Удалить событие «${this.eventLabels[event.eventType]}» команды «${this.getTeamName(event.teamId)}» на ${event.minute}-й минуте (${event.half}-й тайм)?`,
                 'Удалить', true,
             ))
        ) {
            return;
        }

        this.deletingEventId = event.id;
        this.eventError = '';
        const request = this.isCorrectionMode
            ? this.rosterApi.cancelFinishedMatchEvent(this.matchId, event.id)
            : this.rosterApi.cancelManualEvent(this.matchId, event.id);

        request.subscribe({
            next: () => {
                this.notifications.success('Событие удалено');
                this.events = this.events.filter(
                    (item) => item.id !== event.id,
                );
                this.deletingEventId = null;
                this.resetPenaltyShootoutForm();
                if (this.isCorrectionMode) this.store.load(this.matchId);
                this.loadEvents(true);
            },
            error: (error) => {
                this.eventError =
                    error?.error?.message || 'Не удалось удалить событие';
                this.deletingEventId = null;
            },
        });
    }

    getTeamName(teamId: number): string {
        const match = this.store.data()?.match;
        if (match?.homeTeam.id === teamId) return match.homeTeam.name;
        if (match?.awayTeam.id === teamId) return match.awayTeam.name;
        return '';
    }

    get isProtocolSigned(): boolean {
        return this.store.data()?.match.status === 'finished';
    }

    get canEditProtocol(): boolean {
        return this.isCorrectionMode || !this.isProtocolSigned;
    }

    get requiresExtraTime(): boolean {
        const match = this.store.data()?.match;
        return (
            !!match?.extraTimeEnabled &&
            this.homeScore + (match.knockoutTie?.previousScore?.home ?? 0) ===
                this.awayScore + (match.knockoutTie?.previousScore?.away ?? 0)
        );
    }

    get requiresPenaltyShootout(): boolean {
        const match = this.store.data()?.match;
        return Boolean(
            match?.penaltyShootout &&
                (!match.knockoutTie ||
                    (match.knockoutTie.leg === 2 &&
                        match.knockoutTie.firstLegOfficial)) &&
                this.homeScore +
                    (match.knockoutTie?.previousScore?.home ?? 0) +
                    (this.requiresExtraTime ? this.extraHomeScore : 0) ===
                    this.awayScore +
                        (match.knockoutTie?.previousScore?.away ?? 0) +
                        (this.requiresExtraTime ? this.extraAwayScore : 0),
        );
    }

    get homeScore(): number {
        if (this.isProtocolSigned)
            return this.store.data()?.match.homeScore ?? 0;
        const match = this.store.data()?.match;
        if (!match) return 0;

        return this.events
            .filter(
                (event) =>
                    ((event.eventType === 'goal' ||
                        event.eventType === 'penalty_goal') &&
                        event.teamId === match.homeTeam.id) ||
                    (event.eventType === 'own_goal' &&
                        event.teamId === match.awayTeam.id),
            )
            .reduce((total, event) => total + (event.goalValue || 1), 0);
    }

    get awayScore(): number {
        if (this.isProtocolSigned)
            return this.store.data()?.match.awayScore ?? 0;
        const match = this.store.data()?.match;
        if (!match) return 0;

        return this.events
            .filter(
                (event) =>
                    ((event.eventType === 'goal' ||
                        event.eventType === 'penalty_goal') &&
                        event.teamId === match.awayTeam.id) ||
                    (event.eventType === 'own_goal' &&
                        event.teamId === match.homeTeam.id),
            )
            .reduce((total, event) => total + (event.goalValue || 1), 0);
    }

    async signProtocol(): Promise<void> {
        if (this.requiresPenaltyShootout) {
            this.showPenaltyShootoutForm();
            return;
        }

        if (
            this.isProtocolSigned ||
            this.isSigningProtocol ||
            !(await this.confirmation.confirm(
                 'Подписать протокол? После этого редактирование будет невозможно.',
                 'Подписать',
             ))
        ) {
            return;
        }

        this.isSigningProtocol = true;
        this.eventError = '';
        this.rosterApi
            .signManualProtocol(
                this.matchId,
                this.requiresExtraTime
                    ? {
                          extraTime: {
                              home: this.extraHomeScore,
                              away: this.extraAwayScore,
                          },
                      }
                    : {},
            )
            .subscribe({
                next: () => {
                this.notifications.success('Протокол подписан');
                    this.isSigningProtocol = false;
                    this.store.load(this.matchId);
                },
                error: (error) => {
                    this.eventError =
                        error?.error?.message ||
                        'Не удалось подписать протокол';
                    this.isSigningProtocol = false;
                },
            });
    }

    togglePenaltyShootoutForm(): void {
        if (this.isProtocolSigned || this.isSigningProtocol) return;

        if (this.isPenaltyShootoutFormVisible) {
            this.resetPenaltyShootoutForm();
            return;
        }

        this.showPenaltyShootoutForm();
    }

    async savePenaltyShootout(): Promise<void> {
        const match = this.store.data()?.match;
        if (!match || !this.requiresPenaltyShootout || this.isSigningProtocol) {
            return;
        }

        const penalties = {
            home: this.homePenaltyScore,
            away: this.awayPenaltyScore,
            homeKicksTaken: this.homePenaltyKicksTaken,
            awayKicksTaken: this.awayPenaltyKicksTaken,
        };
        const validationError = this.validatePenaltyShootout(penalties);
        if (validationError) {
            this.penaltyShootoutError = validationError;
            return;
        }

        if (
            !(await this.confirmation.confirm(
                 `Подписать протокол? Основной счёт останется ${this.homeScore}:${this.awayScore}, серия пенальти — ${penalties.home}:${penalties.away}.`,
                 'Подписать',
             ))
        ) {
            return;
        }

        this.isSigningProtocol = true;
        this.penaltyShootoutError = '';
        this.rosterApi
            .signManualProtocol(this.matchId, {
                resolutionType: 'penalties',
                ...(this.requiresExtraTime
                    ? {
                          extraTime: {
                              home: this.extraHomeScore,
                              away: this.extraAwayScore,
                          },
                      }
                    : {}),
                penalties: {
                    home: penalties.home!,
                    away: penalties.away!,
                    homeKicksTaken: penalties.homeKicksTaken!,
                    awayKicksTaken: penalties.awayKicksTaken!,
                },
            })
            .subscribe({
                next: () => {
                this.notifications.success('Серия пенальти сохранена, протокол подписан');
                    this.isSigningProtocol = false;
                    this.resetPenaltyShootoutForm();
                    this.store.load(this.matchId);
                },
                error: (error) => {
                    this.penaltyShootoutError =
                        error?.error?.message ||
                        'Не удалось сохранить серию пенальти';
                    this.isSigningProtocol = false;
                },
            });
    }

    toggleTechnicalLossForm(): void {
        if (this.isProtocolSigned || this.isSavingTechnicalLoss) return;

        this.isTechnicalLossFormVisible = !this.isTechnicalLossFormVisible;
        this.technicalResultError = '';
        if (this.isTechnicalLossFormVisible) {
            this.resetPenaltyShootoutForm();
        }
        if (!this.isTechnicalLossFormVisible) {
            this.resetTechnicalLossForm();
        }
    }

    async assignTechnicalLoss(): Promise<void> {
        const match = this.store.data()?.match;
        const reason = this.technicalResultReason.trim();
        const loserTeamId = this.selectedTechnicalLoserTeamId;

        if (!match || this.isProtocolSigned || this.isSavingTechnicalLoss) {
            return;
        }

        if (
            loserTeamId !== match.homeTeam.id &&
            loserTeamId !== match.awayTeam.id
        ) {
            this.technicalResultError =
                'Выберите команду, которой засчитывается техническое поражение';
            return;
        }

        if (!reason) {
            this.technicalResultError =
                'Укажите причину технического поражения';
            return;
        }

        if (reason.length > 1000) {
            this.technicalResultError =
                'Причина не должна превышать 1000 символов';
            return;
        }

        const isHomeTeamLoser = loserTeamId === match.homeTeam.id;
        const winnerTeamId = isHomeTeamLoser
            ? match.awayTeam.id
            : match.homeTeam.id;
        const loserTeamName = isHomeTeamLoser
            ? match.homeTeam.name
            : match.awayTeam.name;

        if (
            !(await this.confirmation.confirm(
                 `Засчитать команде «${loserTeamName}» техническое поражение? Матч завершится со счётом ${isHomeTeamLoser ? '0:5' : '5:0'}, редактирование будет недоступно.`,
                 'Засчитать поражение', true,
             ))
        ) {
            return;
        }

        this.isSavingTechnicalLoss = true;
        this.technicalResultError = '';
        this.rosterApi
            .signTechnicalLoss(this.matchId, {
                resolutionType: 'technical',
                winnerTeamId,
                technicalResultReason: reason,
            })
            .subscribe({
                next: () => {
                this.notifications.success('Техническое поражение засчитано');
                    this.isSavingTechnicalLoss = false;
                    this.resetTechnicalLossForm();
                    this.store.load(this.matchId);
                },
                error: (error) => {
                    this.technicalResultError =
                        error?.error?.message ||
                        'Не удалось сохранить техническое поражение';
                    this.isSavingTechnicalLoss = false;
                },
            });
    }

    getPlayerNameById(playerId?: number): string {
        if (!playerId) return '';
        const data = this.store.data();
        const player = [
            ...(data?.homeRoster ?? []),
            ...(data?.awayRoster ?? []),
        ].find((item) => item.id === playerId);
        return player
            ? [player.lastName, player.firstName, player.middleName]
                  .filter(Boolean)
                  .join(' ')
            : `Игрок #${playerId}`;
    }

    private resetTechnicalLossForm(): void {
        this.isTechnicalLossFormVisible = false;
        this.selectedTechnicalLoserTeamId = null;
        this.technicalResultReason = '';
        this.technicalResultError = '';
    }

    private showPenaltyShootoutForm(): void {
        if (!this.requiresPenaltyShootout) return;

        this.resetTechnicalLossForm();
        this.isPenaltyShootoutFormVisible = true;
        this.penaltyShootoutError = '';
        const initialKicks =
            this.store.data()?.match.penaltyShootout?.initialKicksPerTeam ?? 5;
        this.homePenaltyKicksTaken ??= initialKicks;
        this.awayPenaltyKicksTaken ??= initialKicks;
    }

    private resetPenaltyShootoutForm(): void {
        this.isPenaltyShootoutFormVisible = false;
        this.homePenaltyScore = null;
        this.awayPenaltyScore = null;
        this.homePenaltyKicksTaken = null;
        this.awayPenaltyKicksTaken = null;
        this.penaltyShootoutError = '';
    }

    private validatePenaltyShootout(penalties: {
        home: number | null;
        away: number | null;
        homeKicksTaken: number | null;
        awayKicksTaken: number | null;
    }): string | null {
        const values = [
            penalties.home,
            penalties.away,
            penalties.homeKicksTaken,
            penalties.awayKicksTaken,
        ];
        if (
            values.some(
                (value) =>
                    value === null ||
                    !Number.isInteger(value) ||
                    (value as number) < 0,
            )
        ) {
            return 'Укажите количество голов и выполненных ударов целыми неотрицательными числами';
        }

        const home = penalties.home!;
        const away = penalties.away!;
        const homeKicks = penalties.homeKicksTaken!;
        const awayKicks = penalties.awayKicksTaken!;
        if (home > homeKicks || away > awayKicks) {
            return 'Количество забитых пенальти не может превышать количество ударов';
        }
        if (Math.abs(homeKicks - awayKicks) > 1) {
            return 'Количество выполненных командами ударов может отличаться не более чем на один';
        }
        if (home === away) {
            return 'Завершённая серия пенальти должна определить победителя';
        }

        const initialKicks =
            this.store.data()?.match.penaltyShootout?.initialKicksPerTeam ?? 5;
        const homeClinched =
            home > away + Math.max(initialKicks - awayKicks, 0);
        const awayClinched =
            away > home + Math.max(initialKicks - homeKicks, 0);
        if (
            (homeKicks < initialKicks || awayKicks < initialKicks) &&
            !homeClinched &&
            !awayClinched
        ) {
            return 'Начальная серия может завершиться досрочно только после определения победителя';
        }
        if (
            (homeKicks > initialKicks || awayKicks > initialKicks) &&
            (homeKicks !== awayKicks || Math.abs(home - away) !== 1)
        ) {
            return 'В серии до первого промаха команды должны выполнить одинаковое число ударов, а разница должна составлять один гол';
        }

        return null;
    }

    loadEvents(refresh = false): void {
        if (this.refreshingEvents) return;
        this.refreshingEvents = refresh;
        this.refreshFailed = false;
        this.isLoadingEvents = !refresh;
        this.eventsLoadFailed = false;
        const request = this.isCorrectionMode
            ? this.rosterApi.getFinishedMatchEvents(this.matchId)
            : this.rosterApi.getManualEvents(this.matchId);

        request.subscribe({
            next: (events) => {
                this.events = events;
                this.refreshingEvents = false;
                this.isLoadingEvents = false;
            },
            error: () => {
                // The write succeeded even when refreshing the rest of the timeline failed.
                this.refreshingEvents = false;
                this.refreshFailed = refresh;
                this.eventsLoadFailed = !refresh;
                this.isLoadingEvents = false;
            },
        });
    }
}
