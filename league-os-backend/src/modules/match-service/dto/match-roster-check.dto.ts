import { PlayerPosition } from '../../players/enums/player-position.enum';
import { MatchStatus } from '../../matches/enums/match-status.enum';
import { MatchResolutionType } from '../../matches/enums/match-resolution-type.enum';

export class MatchRosterTeamDto {
  id: number;
  name: string;
  logoUrl?: string;
  rosterApproved: boolean;
}

export class MatchRosterCheckDto {
  match: {
    id: number;
    status: MatchStatus;
    homeScore: number;
    awayScore: number;
    penalties?: {
      home: number;
      away: number;
      homeKicksTaken: number;
      awayKicksTaken: number;
    };
    extraTimeEnabled: boolean;
    knockoutTie?: {
      tiePosition: string | undefined;
      leg: 1 | 2;
      legs: 2;
      firstLegOfficial: boolean;
      previousScore?: { home: number; away: number };
    };
    penaltyShootout?: {
      initialKicksPerTeam: number;
      suddenDeath: boolean;
    };
    resolutionType?: MatchResolutionType;
    technicalResultReason?: string;
    matchDatetime?: string;
    venueName?: string;
    homeTeam: MatchRosterTeamDto;
    awayTeam: MatchRosterTeamDto;
  };
  warnings: MatchRosterWarningsDto;
  homeRoster: MatchRosterPlayerDto[];
  awayRoster: MatchRosterPlayerDto[];
}

export class MatchRosterWarningsDto {
  totalWarningsCount: number;

  playersToCheckCount: number;

  yellowCardsSuspensionCount: number;

  redCardSuspensionCount: number;
}

export type PlayerEligibilityStatus = 'allowed' | 'check' | 'not_allowed';

export type PlayerEligibilityReason =
  | 'none'
  | 'three_yellows'
  | 'four_yellows_suspension'
  | 'yellow_card_threshold_warning'
  | 'accumulated_yellows_suspension'
  | 'red_card_suspension'
  | 'second_yellow_suspension';

export class MatchRosterPlayerDto {
  id: number;
  teamPlayerId: number;
  firstName: string;
  lastName: string;
  middleName?: string;
  photoUrl?: string;
  shirtNumber?: number;
  position?: PlayerPosition;
  isCaptain: boolean;
  yellowCards: number;
  redCards: number;
  secondYellowCards: number;
  eligibilityStatus: PlayerEligibilityStatus;
  eligibilityReason: PlayerEligibilityReason;
}
