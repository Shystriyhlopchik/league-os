import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, map, of, Subject, switchMap, tap } from 'rxjs';
import { MatchApi } from '../../../entities/match/api/match.api';
import { MatchProtocol } from '../../../entities/match/model/match-protocol.types';
import { PlayerCard } from '../../../entities/player-card/model/player-card.types';
import { PlayerCardsApi } from '../../../entities/player-card/api/player-cards.api';

interface RatingSource {
    name: string;
    cards: Map<number, PlayerCard>;
}

@Injectable()
export class MatchViewProtocolStore {
    private readonly api = inject(MatchApi);
    private readonly cardsApi = inject(PlayerCardsApi);
    private readonly requests = new Subject<string>();
    readonly protocol = signal<MatchProtocol | null>(null);
    readonly error = signal(false);
    readonly match = computed(() => this.protocol()?.match);
    readonly events = computed(() => this.protocol()?.events ?? []);
    readonly rosters = computed(
        () => this.protocol()?.rosters ?? { home: [], away: [] },
    );
    readonly players = computed(
        () =>
            new Map(
                [...this.rosters().home, ...this.rosters().away].map(
                    (player) => [player.id, player],
                ),
            ),
    );

    private readonly response = this.requests.pipe(
        switchMap((id) =>
            this.api.getProtocol(id).pipe(
                tap((protocol) => this.protocol.set(protocol)),
                switchMap(({ match }) =>
                    this.cardsApi
                        .getTournamentCards(match.tournament.id, {
                            previousIfEmpty: true,
                        })
                        .pipe(
                            map((data) => ({
                                name: data.tournamentName,
                                cards: new Map(
                                    data.players.map((card) => [
                                        card.playerId,
                                        card,
                                    ]),
                                ),
                            })),
                            catchError(() => of(null)),
                        ),
                ),
                catchError(() => {
                    this.error.set(true);
                    return EMPTY;
                }),
            ),
        ),
    );
    readonly ratings = signal<RatingSource | null | undefined>(undefined);

    constructor() {
        this.response
            .pipe(takeUntilDestroyed())
            .subscribe((data) => this.ratings.set(data));
    }

    load(id: string) {
        this.error.set(false);
        this.protocol.set(null);
        this.ratings.set(undefined);
        this.requests.next(id);
    }
}
