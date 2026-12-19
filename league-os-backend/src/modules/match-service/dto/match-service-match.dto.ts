import { MatchStatus } from '../../matches/enums/match-status.enum';
import { MatchResolutionType } from '../../matches/enums/match-resolution-type.enum';

export interface MatchServiceMatchDto {
  id: number;
  tournamentId: number;
  communityId?: number;
  round?: string;
  matchDatetime?: string;
  status: MatchStatus;
  homeScore: number;
  awayScore: number;

  homeTeam: {
    id: number;
    name: string;
    shortName?: string;
    logoUrl?: string;
  };

  awayTeam: {
    id: number;
    name: string;
    shortName?: string;
    logoUrl?: string;
  };

  venue?: {
    id: number;
    name: string;
  };
}

export interface ProtocolMatchDto extends MatchServiceMatchDto {
  tournamentName: string;
  homeTeam: MatchServiceMatchDto['homeTeam'] & { primaryColor?: string };
  awayTeam: MatchServiceMatchDto['awayTeam'] & { primaryColor?: string };
}

export interface FinishedMatchDto extends ProtocolMatchDto {
  resolutionType?: MatchResolutionType;
  penalties?: { home: number; away: number };
}

export interface OverdueMatchDto extends ProtocolMatchDto {
  protocol: {
    approvedRosters: number;
    eventCount: number;
    homeScore: number;
    awayScore: number;
  };
}

export interface RegistrationMatchDto extends MatchServiceMatchDto {
  minimumPlayers: number;
  maximumPlayers: number;
  registrations: {
    teamId: number;
    status: 'new' | 'draft' | 'returned' | 'submitted' | 'approved';
    selectedCount: number;
    reviewComment: string | null;
  }[];
}
