import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import {
    ActivateRedBallDto,
    FinalizePlayedMatch,
    ActivateRedBallResponse,
    CreateMatchServiceEventDto,
    CreateMatchServiceEventResponse,
    MatchProtocolData,
    MatchProtocolEvent,
    FinishedMatch,
    MatchServiceMatch,
    OverdueMatch,
    MatchRegistration,
    RegistrationMatch,
    MatchServiceSession,
    StartEventRecordingDto,
    StartEventRecordingResponse,
} from '../model/match-service.types';
import { HttpClient } from '@angular/common/http';
import { MatchCommand } from '../model/match-service.types';
import { environment } from '../../../../environments/environment';

@Injectable({
    providedIn: 'root',
})
export class MatchServiceApi {
    private readonly http = inject(HttpClient);
    private readonly apiUrl = environment.apiUrl;

    command(
        matchId: number,
        command: MatchCommand,
    ): Observable<{ data: MatchProtocolData }> {
        return this.http.post<{ data: MatchProtocolData }>(
            `${this.apiUrl}/match-service/matches/${matchId}/commands`,
            command,
        );
    }

    getUnfinishedMatches(): Observable<MatchServiceMatch[]> {
        return this.http.get<MatchServiceMatch[]>(
            `${this.apiUrl}/match-service/unfinished-matches`,
        );
    }

    getAvailableMatches(): Observable<MatchServiceMatch[]> {
        return this.http.get<MatchServiceMatch[]>(
            `${this.apiUrl}/match-service/matches`,
        );
    }

    getOverdueMatches(): Observable<OverdueMatch[]> {
        return this.http.get<OverdueMatch[]>(
            `${this.apiUrl}/match-service/overdue-matches`,
        );
    }

    getFinishedMatches(): Observable<FinishedMatch[]> {
        return this.http.get<FinishedMatch[]>(
            `${this.apiUrl}/match-service/finished-matches`,
        );
    }

    getRegistrationMatches(): Observable<RegistrationMatch[]> {
        return this.http.get<RegistrationMatch[]>(
            `${this.apiUrl}/match-service/registration-matches`,
        );
    }

    getMatchRegistration(
        matchId: number,
        teamId: number,
    ): Observable<MatchRegistration> {
        return this.http.get<MatchRegistration>(
            `${this.apiUrl}/match-service/registration-matches/${matchId}/teams/${teamId}/roster`,
        );
    }

    saveMatchRegistration(
        matchId: number,
        teamId: number,
        teamPlayerIds: number[],
    ): Observable<MatchRegistration> {
        return this.http.put<MatchRegistration>(
            `${this.apiUrl}/match-service/registration-matches/${matchId}/teams/${teamId}/roster`,
            { teamPlayerIds },
        );
    }

    getMatchRegistrationByOfficial(
        matchId: number,
        teamId: number,
    ): Observable<MatchRegistration> {
        return this.http.get<MatchRegistration>(
            `${this.apiUrl}/match-service/match-results/${matchId}/teams/${teamId}/roster`,
        );
    }

    saveMatchRegistrationByOfficial(
        matchId: number,
        teamId: number,
        teamPlayerIds: number[],
        reason?: string,
    ): Observable<MatchRegistration> {
        return this.http.put<MatchRegistration>(
            `${this.apiUrl}/match-service/match-results/${matchId}/teams/${teamId}/roster`,
            { teamPlayerIds, ...(reason ? { reason } : {}) },
        );
    }

    returnMatchRegistration(matchId: number, teamId: number, reason: string) {
        return this.http.post<MatchRegistration>(
            `${this.apiUrl}/match-service/match-results/${matchId}/teams/${teamId}/roster/return`,
            { reason },
        );
    }

    approveMatchRegistration(
        matchId: number,
        teamId: number,
    ): Observable<MatchRegistration> {
        return this.http.post<MatchRegistration>(
            `${this.apiUrl}/match-service/registration-matches/${matchId}/teams/${teamId}/roster/approve`,
            {},
        );
    }

    getFinishedMatchRegistration(
        matchId: number,
        teamId: number,
    ): Observable<MatchRegistration> {
        return this.http.get<MatchRegistration>(
            `${this.apiUrl}/match-service/finished-matches/${matchId}/teams/${teamId}/roster`,
        );
    }

    saveFinishedMatchRegistration(
        matchId: number,
        teamId: number,
        teamPlayerIds: number[],
        reason?: string,
    ): Observable<MatchRegistration> {
        return this.http.put<MatchRegistration>(
            `${this.apiUrl}/match-service/finished-matches/${matchId}/teams/${teamId}/roster`,
            { teamPlayerIds, ...(reason ? { reason } : {}) },
        );
    }

    getSession(matchId: number): Observable<MatchProtocolData> {
        return this.http.get<MatchProtocolData>(
            `${this.apiUrl}/match-service/matches/${matchId}/session`,
        );
    }

    startMatch(matchId: number): Observable<MatchServiceSession> {
        return this.http.post<MatchServiceSession>(
            `${this.apiUrl}/match-service/matches/${matchId}/start`,
            {},
        );
    }

    pauseMatch(matchId: number): Observable<MatchServiceSession> {
        return this.http.post<MatchServiceSession>(
            `${this.apiUrl}/match-service/matches/${matchId}/pause`,
            {},
        );
    }

    resumeMatch(matchId: number): Observable<MatchServiceSession> {
        return this.http.post<MatchServiceSession>(
            `${this.apiUrl}/match-service/matches/${matchId}/resume`,
            {},
        );
    }

    finishHalf(
        matchId: number,
        result: FinalizePlayedMatch = {},
    ): Observable<MatchServiceSession> {
        return this.http.post<MatchServiceSession>(
            `${this.apiUrl}/match-service/matches/${matchId}/finish-half`,
            result,
        );
    }

    startSecondHalf(matchId: number): Observable<MatchServiceSession> {
        return this.http.post<MatchServiceSession>(
            `${this.apiUrl}/match-service/matches/${matchId}/start-second-half`,
            {},
        );
    }

    finishMatch(
        matchId: number,
        result: FinalizePlayedMatch = {},
    ): Observable<MatchServiceSession> {
        return this.http.post<MatchServiceSession>(
            `${this.apiUrl}/match-service/matches/${matchId}/finish`,
            result,
        );
    }

    startEventRecording(
        matchId: number,
        dto: StartEventRecordingDto,
    ): Observable<StartEventRecordingResponse> {
        return this.http.post<StartEventRecordingResponse>(
            `${this.apiUrl}/match-service/matches/${matchId}/events/start-recording`,
            dto,
        );
    }

    createEvent(
        matchId: number,
        dto: CreateMatchServiceEventDto,
    ): Observable<CreateMatchServiceEventResponse> {
        return this.http.post<CreateMatchServiceEventResponse>(
            `${this.apiUrl}/match-service/matches/${matchId}/events`,
            dto,
        );
    }

    cancelEvent(
        matchId: number,
        eventId: number,
    ): Observable<{
        cancelledEvent: MatchProtocolEvent;
        session: MatchServiceSession;
        events: MatchProtocolEvent[];
    }> {
        return this.http.post<{
            cancelledEvent: MatchProtocolEvent;
            session: MatchServiceSession;
            events: MatchProtocolEvent[];
        }>(
            `${this.apiUrl}/match-service/matches/${matchId}/events/${eventId}/cancel`,
            {},
        );
    }

    cancelEventRecording(matchId: number): Observable<MatchServiceSession> {
        return this.http.post<MatchServiceSession>(
            `${this.apiUrl}/match-service/matches/${matchId}/events/cancel-recording`,
            {},
        );
    }

    activateRedBall(
        matchId: number,
        dto: ActivateRedBallDto,
    ): Observable<ActivateRedBallResponse> {
        return this.http.post<ActivateRedBallResponse>(
            `${this.apiUrl}/match-service/matches/${matchId}/red-ball/activate`,
            {
                teamId: Number(dto.teamId),
            },
        );
    }

    signProtocol(matchId: number): Observable<MatchServiceSession> {
        return this.http.post<MatchServiceSession>(
            `${this.apiUrl}/match-service/matches/${matchId}/sign-protocol`,
            {},
        );
    }
}
