import {
    Component,
    ElementRef,
    input,
    OnInit,
    output,
    viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
    CreateManualMatchEvent,
    ManualMatchEvent,
    ManualMatchEventType,
} from '../../entities/match-roster/api/match-roster.api';
import {
    MatchRosterCheck,
    MatchRosterPlayer,
    MatchRosterTeam,
} from '../../entities/match-roster/model/match-roster.types';
import { EventIconComponent, eventLabels } from './event-icon.component';
import { EventPlayerPickerComponent } from './event-player-picker.component';

export const scoringTypes: ManualMatchEventType[] = [
    'goal',
    'own_goal',
    'penalty_goal',
];
const manualTypes: ManualMatchEventType[] = [
    'goal',
    'own_goal',
    'red_ball',
    'yellow_card',
    'second_yellow_card',
    'red_card',
];
const correctionTypes: ManualMatchEventType[] = [
    ...manualTypes,
    'penalty_goal',
    'penalty_missed',
];

const nonScoringTypes = correctionTypes.filter(
    (type) => !scoringTypes.includes(type),
);

@Component({
    selector: 'app-event-editor',
    imports: [FormsModule, EventIconComponent, EventPlayerPickerComponent],
    templateUrl: './event-editor.component.html',
    styleUrl: './event-editor.component.scss',
})
export class EventEditorComponent implements OnInit {
    readonly data = input.required<MatchRosterCheck>();
    readonly latest = input<ManualMatchEvent>();
    readonly correction = input(false);
    readonly scoreLocked = input(false);
    readonly busy = input(false);
    readonly saving = input(false);
    readonly failure = input('');
    readonly save = output<CreateManualMatchEvent>();
    readonly changed = output<void>();
    readonly openRoster = output<number>();
    private readonly picker = viewChild.required(EventPlayerPickerComponent);
    private readonly minuteInput =
        viewChild.required<ElementRef<HTMLInputElement>>('minuteInput');
    private readonly firstTeam =
        viewChild.required<ElementRef<HTMLButtonElement>>('teamButton');
    readonly labels = eventLabels;
    readonly halves = [1, 2] as const;
    readonly shortLabels = {
        ...eventLabels,
        yellow_card: 'Жёлтая',
        second_yellow_card: '2-я жёлтая',
        red_card: 'Красная',
    };
    minute: number | null = null;
    half: 1 | 2 = 1;
    type: ManualMatchEventType = 'goal';
    team?: MatchRosterTeam;
    player?: MatchRosterPlayer;
    assist?: MatchRosterPlayer;
    error = '';
    private pickingAssist = false;
    private pendingTeam?: MatchRosterTeam;

    ngOnInit(): void {
        const last = this.latest();
        this.type = this.types[0];
        this.half = last?.half ?? 1;
        this.minute = last?.minute ?? null;
    }

    get types() {
        if (this.scoreLocked()) return nonScoringTypes;
        return this.correction() ? correctionTypes : manualTypes;
    }

    get teams() {
        const { homeTeam, awayTeam } = this.data().match;
        return [homeTeam, awayTeam];
    }

    clearError(): void {
        this.error = '';
        if (this.failure()) this.changed.emit();
    }

    step(delta: number): void {
        this.minute = Math.min(
            200,
            Math.max(0, Math.trunc(this.minute ?? 0) + delta),
        );
        this.clearError();
    }

    setType(type: ManualMatchEventType): void {
        this.clearError();
        this.type = type;
        if (type !== 'goal') this.assist = undefined;
        if (type === 'red_ball') this.player = undefined;
    }

    chooseTeam(team: MatchRosterTeam, assist = false): void {
        this.clearError();
        if (this.type === 'red_ball') {
            this.team = team;
            return;
        }
        // Cancelling the picker must leave the previous team and players intact.
        this.pendingTeam = team;
        this.pickingAssist = assist;
        const data = this.data();
        this.picker().open({
            team,
            players:
                team.id === data.match.homeTeam.id
                    ? data.homeRoster
                    : data.awayRoster,
            title: assist
                ? 'Ассистент'
                : this.type === 'goal'
                  ? 'Автор гола'
                  : 'Выберите игрока',
            selected: assist ? this.assist?.id : this.player?.id,
            exclude: assist ? this.player?.id : undefined,
        });
    }

    pick(player: MatchRosterPlayer): void {
        if (this.pickingAssist) {
            this.assist = player;
        } else {
            if (
                this.pendingTeam?.id !== this.team?.id ||
                player.id === this.assist?.id
            ) {
                this.assist = undefined;
            }
            this.team = this.pendingTeam;
            this.player = player;
        }
        this.clearError();
    }

    resetAfterSave(): void {
        this.team = this.player = this.assist = undefined;
        this.type = this.types[0];
        this.clearError();
    }

    reset(): void {
        this.resetAfterSave();
        this.minute = null;
        this.half = 1;
    }

    submit(): void {
        if (this.busy()) return;
        if (
            this.minute === null ||
            !Number.isInteger(this.minute) ||
            this.minute < 0 ||
            this.minute > 200
        ) {
            this.error = 'Укажите минуту целым числом от 0 до 200';
            this.minuteInput().nativeElement.focus();
            return;
        }
        if (!this.team) {
            this.error =
                this.type === 'red_ball'
                    ? 'Выберите команду'
                    : 'Выберите команду и игрока';
            this.firstTeam().nativeElement.focus();
            return;
        }
        if (!this.player && this.type !== 'red_ball') {
            this.chooseTeam(this.team);
            return;
        }
        this.save.emit({
            minute: this.minute,
            half: this.half,
            teamId: this.team.id,
            eventType: this.type,
            playerId: this.player?.id,
            assistPlayerId: this.assist?.id,
        });
    }
}
