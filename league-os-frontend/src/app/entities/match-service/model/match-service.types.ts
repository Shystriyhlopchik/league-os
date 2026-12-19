import { MatchStatus } from '../../match/model/match.types';
import type { MatchRosterCheckMatch } from '../../match-roster/model/match-roster.types';

export interface FinalizePlayedMatch {
    extraTime?: { home: number; away: number };
    penalties?: {
        home: number;
        away: number;
        homeKicksTaken: number;
        awayKicksTaken: number;
    };
}

export interface MatchServiceMatch {
    id: number;
    tournamentId: number;
    communityId?: number;
    round?: string;
    matchDatetime?: string;
    status: MatchStatus;
    homeScore: number;
    awayScore: number;
    homeTeam: MatchServiceTeam;
    awayTeam: MatchServiceTeam;
    venue?: MatchServiceVenue;
}

export interface FinishedMatch extends MatchServiceMatch {
    tournamentName: string;
    resolutionType?: MatchRosterCheckMatch['resolutionType'];
    penalties?: { home: number; away: number };
}

export interface OverdueMatch extends MatchServiceMatch {
    tournamentName: string;
    protocol: {
        approvedRosters: number;
        eventCount: number;
        homeScore: number;
        awayScore: number;
    };
}

export interface RegistrationSummary {
    teamId: number;
    status: 'new' | 'draft' | 'returned' | 'submitted' | 'approved';
    selectedCount: number;
    reviewComment: string | null;
}

export interface RegistrationMatch extends MatchServiceMatch {
    minimumPlayers: number;
    maximumPlayers: number;
    registrations: RegistrationSummary[];
}

export interface MatchServiceTeam {
    id: number;
    name: string;
    primaryColor?: string;
    shortName?: string;
    logoUrl?: string;
}

export interface MatchServiceVenue {
    id: number;
    name: string;
}

export type PlayerEligibilityStatus = 'allowed' | 'check' | 'not_allowed';
export type PlayerEligibilityReason =
    | 'none'
    | 'three_yellows'
    | 'four_yellows_suspension'
    | 'red_card_suspension'
    | 'second_yellow_suspension';

export interface MatchRegistrationPlayer {
    id: number;
    teamPlayerId: number;
    firstName: string;
    lastName: string;
    middleName?: string;
    photoUrl?: string;
    shirtNumber?: number;
    position?: string;
    isCaptain: boolean;
    yellowCards: number;
    redCards: number;
    secondYellowCards: number;
    eligibilityStatus: PlayerEligibilityStatus;
    eligibilityReason: PlayerEligibilityReason;
    isSelected: boolean;
}

export interface MatchRegistration {
    match: MatchServiceMatch;
    team: MatchServiceTeam;
    isSubmitted: boolean;
    isApproved: boolean;
    players: MatchRegistrationPlayer[];
    minimumPlayers?: number;
    maximumPlayers?: number;
    reviewComment?: string | null;
    workflowHistory?: {
        action: 'returned' | 'edited_by_official' | 'corrected_finished';
        at: string;
        actorUserId: number;
        reason: string;
    }[];
}

export type MatchServiceStatus =
    | 'not_started'
    | 'first_half'
    | 'half_time'
    | 'second_half'
    | 'paused'
    | 'event_recording'
    | 'finished'
    | 'protocol_signed';

export type MatchEventType =
    | 'goal'
    | 'own_goal'
    | 'yellow_card'
    | 'second_yellow_card'
    | 'red_card'
    | 'red_ball';

export interface MatchServiceSession {
    revision?: number;
    id: number;
    matchId: number;
    status: MatchServiceStatus;
    previousStatus?: MatchServiceStatus | null;
    currentHalf: number;
    elapsedSeconds: number;
    startedAt?: string | null;
    pausedAt?: string | null;
    finishedAt?: string | null;
    homeScore: number;
    awayScore: number;
}

export interface MatchProtocolRosterPlayer {
    id: number;
    matchRosterPlayerId: number;
    teamPlayerId?: number;
    firstName: string;
    lastName: string;
    middleName?: string;
    shirtNumber?: number;
    isCaptain: boolean;
}

export interface MatchProtocolEvent {
    goalValue?: number;
    id: number;
    clientEventId?: string;
    eventType: MatchEventType;
    matchId: number;
    teamId: number;
    playerId?: number;
    assistPlayerId?: number;
    secondaryPlayerId?: number;
    half?: number;
    second?: number;
    minute?: number;
    description?: string;
    isCancelled: boolean;
}

export type MatchCommandAction =
    | 'start'
    | 'pause'
    | 'resume'
    | 'finish-half'
    | 'start-second-half'
    | 'finish'
    | 'start-recording'
    | 'cancel-recording'
    | 'event'
    | 'cancel-event'
    | 'red-ball'
    | 'sign'
    | 'recover'
    | 'reset';
export interface MatchCommand {
    id: string;
    action: MatchCommandAction;
    expectedRevision: number;
    occurredAt: string;
    elapsedSeconds: number;
    event?: CreateMatchServiceEventDto;
    eventType?: MatchEventType;
    eventId?: number;
    eventClientId?: string;
    teamId?: number;
    result?: FinalizePlayedMatch;
    reason?: string;
}

export interface MatchProtocolData {
    match: {
        id: number;
        tournamentId: number;
        round?: string;
        status: MatchStatus;
        matchDatetime?: string;
        homeTeam: MatchServiceTeam;
        awayTeam: MatchServiceTeam;
        venue?: MatchServiceVenue;
        knockoutTie?: MatchRosterCheckMatch['knockoutTie'];
        matchRules?: {
            extraTime: { enabled: boolean };
            penalties: { enabled: boolean; initialKicksPerTeam?: number };
        };
    };

    session: MatchServiceSession;

    rosters: {
        home: MatchProtocolRosterPlayer[];
        away: MatchProtocolRosterPlayer[];
    };

    events: MatchProtocolEvent[];

    redBalls: MatchRedBallState;
}

export interface StartEventRecordingDto {
    eventType: MatchEventType;
}

export interface StartEventRecordingResponse {
    session: MatchServiceSession;
    eventDraft: {
        eventType: MatchEventType;
        half: number;
        second: number;
        minute: number;
    };
}

export interface CreateMatchServiceEventDto {
    eventType: MatchEventType;
    teamId: number;
    playerId?: number;
    assistPlayerId?: number;
    secondaryPlayerId?: number;
    half?: number;
    second?: number;
    minute?: number;
    autoResume?: boolean;
    description?: string;
    clientEventId?: string;
}

export interface CreateMatchServiceEventResponse {
    event: MatchProtocolEvent;
    session: MatchServiceSession;
    redBalls: MatchRedBallState;
    duplicated: boolean;
}

export type RedBallStatus =
    'active' | 'completed_by_goal' | 'completed_by_time' | 'cancelled';

export interface MatchRedBall {
    id: number;
    teamId: number;
    activatedHalf: number;
    activatedSecond: number;
    durationSeconds: number;
    status: RedBallStatus;
}

export interface MatchRedBallState {
    active: MatchRedBall[];
    usedTeamIds: number[];
}

export interface ActivateRedBallDto {
    teamId: number;
}

export interface ActivateRedBallResponse {
    redBall: MatchRedBall;
    session: MatchServiceSession;
    events: MatchProtocolEvent[];
    redBalls: MatchRedBallState;
}
