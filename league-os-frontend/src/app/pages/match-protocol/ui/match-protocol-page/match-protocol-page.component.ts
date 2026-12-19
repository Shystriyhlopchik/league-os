import { ConfirmDialogService } from '../../../../shared/ui/notification';
import {
    Component,
    computed,
    DestroyRef,
    effect,
    inject,
    signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { InfoCardComponent } from '../../../../shared/ui/info-card/info-card.component';
import { MatchProtocolStore } from '../../model/match-protocol.store';
import { elapsedAt, validElapsedSeconds } from '../../model/match-command-state';
import {
    MatchEventType,
    FinalizePlayedMatch,
    MatchProtocolRosterPlayer,
    StartEventRecordingResponse,
} from '../../../../entities/match-service/model/match-service.types';

type GoalStep = 'team' | 'scorer' | 'assist';
type CardEventType = 'yellow_card' | 'second_yellow_card' | 'red_card';
type CardStep = 'team' | 'player';
type OwnGoalStep = 'team' | 'player';

interface GoalDraft {
    eventType: 'goal';
    half: number;
    second: number;
    minute: number;
    teamId?: number;
    playerId?: number;
    assistPlayerId?: number;
}
interface CardDraft {
    eventType: CardEventType;
    half: number;
    second: number;
    minute: number;
    teamId?: number;
    playerId?: number;
}

interface OwnGoalDraft {
    eventType: 'own_goal';
    half: number;
    second: number;
    minute: number;
    teamId?: number;
    playerId?: number;
}

@Component({
    selector: 'app-match-protocol-page',
    imports: [PageHeaderComponent, InfoCardComponent, DatePipe, FormsModule, RouterLink],
    templateUrl: './match-protocol-page.component.html',
    styleUrl: './match-protocol-page.component.scss',
    providers: [MatchProtocolStore],
})
export class MatchProtocolPageComponent {
    private readonly confirmation = inject(ConfirmDialogService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly destroyRef = inject(DestroyRef);

    readonly store = inject(MatchProtocolStore);

    readonly now = signal(Date.now());
    readonly isGoalModalOpen = signal(false);
    readonly goalStep = signal<GoalStep>('team');
    readonly goalDraft = signal<GoalDraft | null>(null);
    readonly isCardModalOpen = signal(false);
    readonly cardStep = signal<CardStep>('team');
    readonly cardDraft = signal<CardDraft | null>(null);
    readonly isOwnGoalModalOpen = signal(false);
    readonly ownGoalStep = signal<OwnGoalStep>('team');
    readonly ownGoalDraft = signal<OwnGoalDraft | null>(null);
    readonly isRedBallModalOpen = signal(false);
    readonly wasExpiredRedBallSynced = signal(false);
    readonly isProtocolSigned = computed(() => {
        return this.store.session()?.status === 'protocol_signed';
    });

    readonly matchId = Number(this.route.snapshot.paramMap.get('matchId'));
    extraHome = 0;
    extraAway = 0;
    penaltyHome = 0;
    penaltyAway = 0;
    homeKicks = 5;
    awayKicks = 5;
    recoveryReason = '';
    recoverySeconds = 0;
    resetReason = '';
    resetAcknowledged = false;

    async resetService(): Promise<void> {
        await this.store.resetService(this.resetReason, this.resetAcknowledged);
        if (this.store.notice()) {
            this.isGoalModalOpen.set(false);
            this.isCardModalOpen.set(false);
            this.isOwnGoalModalOpen.set(false);
            this.isRedBallModalOpen.set(false);
            this.goalDraft.set(null);
            this.cardDraft.set(null);
            this.ownGoalDraft.set(null);
            this.resetAcknowledged = false;
            requestAnimationFrame(() => document.getElementById('match-reset-result')?.focus());
        }
    }

    get aggregateHome(): number {
        return (
            (this.store.session()?.homeScore ?? 0) +
            (this.store.match()?.knockoutTie?.previousScore?.home ?? 0)
        );
    }
    get aggregateAway(): number {
        return (
            (this.store.session()?.awayScore ?? 0) +
            (this.store.match()?.knockoutTie?.previousScore?.away ?? 0)
        );
    }
    get needsExtraTime(): boolean {
        return (
            !!this.store.match()?.matchRules?.extraTime.enabled &&
            this.aggregateHome === this.aggregateAway
        );
    }
    get needsPenalties(): boolean {
        return (
            !!this.store.match()?.matchRules?.penalties.enabled &&
            this.aggregateHome + (this.needsExtraTime ? this.extraHome : 0) ===
                this.aggregateAway + (this.needsExtraTime ? this.extraAway : 0)
        );
    }
    private finalResult(): FinalizePlayedMatch {
        return {
            ...(this.needsExtraTime
                ? { extraTime: { home: this.extraHome, away: this.extraAway } }
                : {}),
            ...(this.needsPenalties
                ? {
                      penalties: {
                          home: this.penaltyHome,
                          away: this.penaltyAway,
                          homeKicksTaken: this.homeKicks,
                          awayKicksTaken: this.awayKicks,
                      },
                  }
                : {}),
        };
    }

    readonly displaySeconds = computed(() => {
        const data = this.store.data();
        return data ? elapsedAt(data, this.now()) : 0;
    });

    readonly clockRecoveryRequired = computed(() =>
        this.store.match()?.status === 'live' && !validElapsedSeconds(this.displaySeconds()),
    );

    readonly displayTime = computed(() => {
        const totalSeconds = this.displaySeconds();
        if (!validElapsedSeconds(totalSeconds)) return '—:—';
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;

        return `${this.pad(minutes)}:${this.pad(seconds)}`;
    });

    readonly goalPlayers = computed(() => {
        const draft = this.goalDraft();
        const match = this.store.match();
        const rosters = this.store.rosters();

        if (!draft?.teamId || !match) {
            return [];
        }

        return draft.teamId === match.homeTeam.id ? rosters.home : rosters.away;
    });

    readonly selectedGoalTeamName = computed(() => {
        const draft = this.goalDraft();
        const match = this.store.match();

        if (!draft?.teamId || !match) {
            return '';
        }

        if (draft.teamId === match.homeTeam.id) {
            return match.homeTeam.shortName || match.homeTeam.name;
        }

        if (draft.teamId === match.awayTeam.id) {
            return match.awayTeam.shortName || match.awayTeam.name;
        }

        return '';
    });

    readonly cardPlayers = computed(() => {
        const draft = this.cardDraft();
        const match = this.store.match();
        const rosters = this.store.rosters();

        if (!draft?.teamId || !match) {
            return [];
        }

        return draft.teamId === match.homeTeam.id ? rosters.home : rosters.away;
    });

    readonly selectedCardTeamName = computed(() => {
        const draft = this.cardDraft();
        const match = this.store.match();

        if (!draft?.teamId || !match) {
            return '';
        }

        if (draft.teamId === match.homeTeam.id) {
            return match.homeTeam.shortName || match.homeTeam.name;
        }

        if (draft.teamId === match.awayTeam.id) {
            return match.awayTeam.shortName || match.awayTeam.name;
        }

        return '';
    });

    readonly cardModalTitle = computed(() => {
        const eventType = this.cardDraft()?.eventType;

        if (eventType === 'yellow_card') {
            return 'Жёлтая карточка';
        }

        if (eventType === 'second_yellow_card') {
            return 'Вторая жёлтая карточка';
        }

        if (eventType === 'red_card') {
            return 'Красная карточка';
        }

        return 'Карточка';
    });

    readonly ownGoalPlayers = computed(() => {
        const draft = this.ownGoalDraft();
        const match = this.store.match();
        const rosters = this.store.rosters();

        if (!draft?.teamId || !match) {
            return [];
        }

        return draft.teamId === match.homeTeam.id ? rosters.home : rosters.away;
    });

    readonly selectedOwnGoalTeamName = computed(() => {
        const draft = this.ownGoalDraft();
        const match = this.store.match();

        if (!draft?.teamId || !match) {
            return '';
        }

        if (draft.teamId === match.homeTeam.id) {
            return match.homeTeam.shortName || match.homeTeam.name;
        }

        if (draft.teamId === match.awayTeam.id) {
            return match.awayTeam.shortName || match.awayTeam.name;
        }

        return '';
    });

    readonly activeRedBallTeamName = computed(() => {
        const activeRedBall = this.store.activeRedBall();
        const match = this.store.match();

        if (!activeRedBall || !match) {
            return '';
        }

        if (activeRedBall.teamId === match.homeTeam.id) {
            return match.homeTeam.shortName || match.homeTeam.name;
        }

        if (activeRedBall.teamId === match.awayTeam.id) {
            return match.awayTeam.shortName || match.awayTeam.name;
        }

        return '';
    });

    readonly redBallRemainingSeconds = computed(() => {
        const activeRedBall = this.store.activeRedBall();

        if (!activeRedBall) {
            return 0;
        }

        const passedSeconds =
            this.displaySeconds() - activeRedBall.activatedSecond;
        const remaining = activeRedBall.durationSeconds - passedSeconds;

        return Math.max(remaining, 0);
    });

    readonly redBallRemainingTime = computed(() => {
        const totalSeconds = this.redBallRemainingSeconds();

        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;

        return `${this.pad(minutes)}:${this.pad(seconds)}`;
    });

    readonly visibleActiveRedBall = computed(() => {
        const activeRedBall = this.store.activeRedBall();

        if (!activeRedBall) {
            return null;
        }

        if (this.redBallRemainingSeconds() <= 0) {
            return null;
        }

        return activeRedBall;
    });

    constructor() {
        this.store.load(this.matchId);

        const timerId = window.setInterval(() => {
            this.now.set(Date.now());
        }, 1000);

        const beforeUnloadHandler = (event: BeforeUnloadEvent) => {
            if (this.canLeavePage()) {
                return;
            }

            event.preventDefault();
        };

        window.addEventListener('beforeunload', beforeUnloadHandler);

        this.destroyRef.onDestroy(() => {
            window.clearInterval(timerId);
            window.removeEventListener('beforeunload', beforeUnloadHandler);
        });

        effect(() => {
            const activeRedBall = this.store.activeRedBall();
            const remainingSeconds = this.redBallRemainingSeconds();

            if (!activeRedBall) {
                this.wasExpiredRedBallSynced.set(false);
                return;
            }

            if (remainingSeconds > 0) {
                this.wasExpiredRedBallSynced.set(false);
                return;
            }

            if (this.wasExpiredRedBallSynced()) {
                return;
            }

            this.wasExpiredRedBallSynced.set(true);
            this.store.load(this.matchId);
        });
    }

    goBack(): void {
        this.router.navigate([
            '/dashboard/match-service',
            this.matchId,
            'rosters',
        ]);
    }

    start(): void {
        this.store.start(this.matchId);
    }

    pause(): void {
        this.store.pause(this.matchId);
    }

    resume(): void {
        this.store.resume(this.matchId);
    }

    finishHalf(): void {
        this.store.finishHalf(
            this.matchId,
            this.store.session()?.currentHalf === 2 ? this.finalResult() : {},
        );
    }

    startSecondHalf(): void {
        this.store.startSecondHalf(this.matchId);
    }

    finishMatch(): void {
        this.store.finishMatch(this.matchId, this.finalResult());
    }

    startGoalRecording(): void {
        this.store.startEventRecording(this.matchId, 'goal', (response) => {
            this.goalDraft.set({
                eventType: 'goal',
                half: response.eventDraft.half,
                second: response.eventDraft.second,
                minute: response.eventDraft.minute,
            });

            this.goalStep.set('team');
            this.isGoalModalOpen.set(true);
        });
    }

    async cancelEvent(eventId: number): Promise<void> {
        if ((await this.confirmation.confirm('Отменить событие?', 'Отменить событие', true))) {
            this.store.cancelEvent(this.matchId, eventId);
        }
    }

    closeGoalModal(): void {
        this.isGoalModalOpen.set(false);
        this.goalDraft.set(null);
        this.goalStep.set('team');
    }

    cancelGoalRecording(): void {
        this.store.cancelEventRecording(this.matchId);
        this.closeGoalModal();
    }

    getPlayerName(player: MatchProtocolRosterPlayer): string {
        const number = player.shirtNumber ? `№${player.shirtNumber} ` : '';

        return (
            number +
            [player.lastName, player.firstName, player.middleName]
                .filter(Boolean)
                .join(' ')
        );
    }

    private pad(value: number): string {
        return value.toString().padStart(2, '0');
    }

    selectGoalTeam(teamId: number): void {
        const current = this.goalDraft();

        if (!current) {
            return;
        }

        this.goalDraft.set({
            ...current,
            teamId,
        });

        this.goalStep.set('scorer');
    }

    selectGoalScorer(playerId: number): void {
        const current = this.goalDraft();

        if (!current) {
            return;
        }

        this.goalDraft.set({
            ...current,
            playerId,
        });

        this.goalStep.set('assist');
    }

    selectGoalAssist(assistPlayerId?: number): void {
        const current = this.goalDraft();

        if (!current || !current.teamId || !current.playerId) {
            return;
        }

        this.store.createEvent(this.matchId, {
            eventType: current.eventType,
            teamId: current.teamId,
            playerId: current.playerId,
            assistPlayerId,
            half: current.half,
            second: current.second,
            minute: current.minute,
            autoResume: true,
            clientEventId: crypto.randomUUID(),
        });

        this.closeGoalModal();
    }

    startCardRecording(eventType: CardEventType): void {
        this.store.startEventRecording(this.matchId, eventType, (response) => {
            this.cardDraft.set({
                eventType,
                half: response.eventDraft.half,
                second: response.eventDraft.second,
                minute: response.eventDraft.minute,
            });

            this.cardStep.set('team');
            this.isCardModalOpen.set(true);
        });
    }

    selectCardTeam(teamId: number): void {
        const current = this.cardDraft();

        if (!current) {
            return;
        }

        this.cardDraft.set({
            ...current,
            teamId,
        });

        this.cardStep.set('player');
    }

    selectCardPlayer(playerId: number): void {
        const current = this.cardDraft();

        if (!current || !current.teamId) {
            return;
        }

        this.store.createEvent(this.matchId, {
            eventType: current.eventType,
            teamId: current.teamId,
            playerId,
            half: current.half,
            second: current.second,
            minute: current.minute,
            autoResume: true,
            clientEventId: crypto.randomUUID(),
        });

        this.closeCardModal();
    }

    closeCardModal(): void {
        this.isCardModalOpen.set(false);
        this.cardDraft.set(null);
        this.cardStep.set('team');
    }

    cancelCardRecording(): void {
        this.store.cancelEventRecording(this.matchId);
        this.closeCardModal();
    }

    startOwnGoalRecording(): void {
        this.store.startEventRecording(this.matchId, 'own_goal', (response) => {
            this.ownGoalDraft.set({
                eventType: 'own_goal',
                half: response.eventDraft.half,
                second: response.eventDraft.second,
                minute: response.eventDraft.minute,
            });

            this.ownGoalStep.set('team');
            this.isOwnGoalModalOpen.set(true);
        });
    }

    selectOwnGoalTeam(teamId: number): void {
        const current = this.ownGoalDraft();

        if (!current) {
            return;
        }

        this.ownGoalDraft.set({
            ...current,
            teamId,
        });

        this.ownGoalStep.set('player');
    }

    selectOwnGoalPlayer(playerId: number): void {
        const current = this.ownGoalDraft();

        if (!current || !current.teamId) {
            return;
        }

        this.store.createEvent(this.matchId, {
            eventType: current.eventType,
            teamId: current.teamId,
            playerId,
            half: current.half,
            second: current.second,
            minute: current.minute,
            autoResume: true,
            clientEventId: crypto.randomUUID(),
        });

        this.closeOwnGoalModal();
    }

    closeOwnGoalModal(): void {
        this.isOwnGoalModalOpen.set(false);
        this.ownGoalDraft.set(null);
        this.ownGoalStep.set('team');
    }

    cancelOwnGoalRecording(): void {
        this.store.cancelEventRecording(this.matchId);
        this.closeOwnGoalModal();
    }

    openRedBallModal(): void {
        this.isRedBallModalOpen.set(true);
    }

    closeRedBallModal(): void {
        this.isRedBallModalOpen.set(false);
    }

    activateRedBall(teamId: number): void {
        this.store.activateRedBall(this.matchId, teamId);
        this.closeRedBallModal();
    }

    isRedBallUsed(teamId: number): boolean {
        return this.store.redBalls().usedTeamIds.includes(teamId);
    }

    signProtocol(): void {
        this.store.signProtocol(this.matchId);
    }

    goToMatchServiceList(): void {
        this.router.navigate(['/dashboard/match-service']);
    }

    canLeavePage(): boolean {
        return this.isProtocolSigned() && this.store.pendingCount() === 0;
    }
}
