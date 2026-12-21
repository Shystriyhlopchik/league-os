import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import {
    TournamentPlayerCards,
    TournamentPlayerStatistics,
} from '../model/player-card.types';

@Injectable({ providedIn: 'root' })
export class PlayerCardsApi {
    private readonly http = inject(HttpClient);

    getStatistics(
        tournamentId: number,
    ): Observable<TournamentPlayerStatistics> {
        return this.http.get<TournamentPlayerStatistics>(
            `${environment.apiUrl}/players/statistics/tournament/${tournamentId}`,
        );
    }

    getTournamentCards(
        tournamentId: number,
        options?: { previousIfEmpty?: boolean },
    ): Observable<TournamentPlayerCards> {
        return this.http.get<TournamentPlayerCards>(
            `${environment.apiUrl}/players/cards/tournament/${tournamentId}`,
            {
                params: options?.previousIfEmpty
                    ? { previousIfEmpty: true }
                    : {},
            },
        );
    }
}
