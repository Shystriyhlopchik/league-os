import { MatchStatus } from './match.types';

export interface MatchCardVm {
    postponed?: boolean;
    id: number;
    round: string;
    status: MatchStatus;
    matchDateTime: string | Date;

    homeTeamId: number;
    homeTeamName: string;
    homeTeamLogoUrl: string;
    homeTeamScore: number | null;

    awayTeamId: number;
    awayTeamName: string;
    awayTeamLogoUrl: string;
    awayTeamScore: number | null;

    venueName: string | null;

    competitionLogoUrl?: string | null;
    competitionName: string;

    seasonYear: number;
}

export type MatchCardState = MatchStatus | 'pending' | 'postponed';

export function matchCardState(match: MatchCardVm, now: Date): MatchCardState {
    if (match.postponed) return 'postponed';
    if (match.status !== 'scheduled') return match.status;
    const start = new Date(match.matchDateTime);
    if (!Number.isFinite(start.getTime())) return 'postponed';
    return start < now ? 'pending' : 'scheduled';
}
