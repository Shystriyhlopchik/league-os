import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject } from 'rxjs';
import { PlayerCardsApi } from '../../entities/player-card/api/player-cards.api';
import { TournamentPlayerCards } from '../../entities/player-card/model/player-card.types';
import { TournamentsApi } from '../../entities/tournaments/api/tournaments.api';
import { PlayersPageComponent } from './players-page.component';

describe('Full player rating navigation', () => {
    it('uses the home rating source only for the explicit link and clears it on normal navigation', async () => {
        const previous = new Subject<TournamentPlayerCards>();
        const getTournamentCards = jasmine
            .createSpy()
            .and.returnValues(
                previous,
                of({ tournamentId: 7, tournamentName: 'Зима', players: [] }),
            );
        TestBed.configureTestingModule({
            providers: [
                provideRouter([
                    { path: 'players', component: PlayersPageComponent },
                ]),
                { provide: PlayerCardsApi, useValue: { getTournamentCards } },
                {
                    provide: TournamentsApi,
                    useValue: {
                        getActiveTournament: () => of({ id: 7, name: 'Зима' }),
                    },
                },
            ],
        });
        const router = await RouterTestingHarness.create();
        const page = await router.navigateByUrl(
            '/players?previousIfEmpty=true',
            PlayersPageComponent,
        );
        expect(getTournamentCards).toHaveBeenCalledWith(7, {
            previousIfEmpty: true,
        });
        expect(page.tournamentName()).toBeNull();
        previous.next({
            tournamentId: 6,
            tournamentName: 'Лето',
            ratingVersion: 1,
            players: [{ playerId: 1 }] as TournamentPlayerCards['players'],
        });
        expect(page.isPrevious()).toBeTrue();
        expect(page.tournamentName()).toBe('Лето');

        await router.navigateByUrl('/players', PlayersPageComponent);
        expect(getTournamentCards).toHaveBeenCalledWith(7, {
            previousIfEmpty: false,
        });
        expect(page.isPrevious()).toBeFalse();
        expect(page.tournamentName()).toBe('Зима');
        expect(page.cards()).toEqual([]);
    });
});
