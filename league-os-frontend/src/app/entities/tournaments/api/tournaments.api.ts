import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Tournament } from '../model/tournaments.model';
import { TournamentChampion } from '../model/tournament-champion.model';

export interface StatisticsEdition {
    id: number;
    name: string;
    finished: boolean;
    played: number;
    goals: number;
}

@Injectable({
    providedIn: 'root',
})
export class TournamentsApi {
    private readonly apiUrl = `${environment.apiUrl}/tournaments`;
    private readonly http = inject(HttpClient);

    getTournamentsSeason(seasonId: number): Observable<Tournament[]> {
        return this.http.get<Tournament[]>(`${this.apiUrl}/season/${seasonId}`);
    }

    getActiveTournament(): Observable<Tournament | null> {
        return this.http.get<Tournament | null>(`${this.apiUrl}/active`);
    }

    getStatisticsEditions(
        tournamentId: number,
    ): Observable<StatisticsEdition[]> {
        return this.http.get<StatisticsEdition[]>(
            `${this.apiUrl}/${tournamentId}/statistics-editions`,
        );
    }

    getChampion(tournamentId: number): Observable<TournamentChampion> {
        return this.http.get<TournamentChampion>(
            `${this.apiUrl}/${tournamentId}/champion`,
        );
    }
}
