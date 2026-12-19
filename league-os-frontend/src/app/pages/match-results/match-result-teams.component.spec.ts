import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MatchRosterCheckStore } from '../../entities/match-roster/model/match-roster-check.store';
import { MatchRosterApi } from '../../entities/match-roster/api/match-roster.api';
import { MatchResultTeamsComponent } from './match-result-teams.component';

describe('Aggregate-aware manual results', () => {
    let component: MatchResultTeamsComponent;
    let match: { [key: string]: any };

    beforeEach(() => {
        match = {
            id: 1,
            status: 'scheduled',
            homeScore: 0,
            awayScore: 0,
            homeTeam: { id: 10, name: 'А' },
            awayTeam: { id: 20, name: 'Б' },
            extraTimeEnabled: false,
            penaltyShootout: { initialKicksPerTeam: 5, suddenDeath: true },
            knockoutTie: {
                leg: 2,
                legs: 2,
                firstLegOfficial: true,
                previousScore: { home: 0, away: 2 },
            },
        };
        TestBed.configureTestingModule({
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            paramMap: convertToParamMap({ matchId: '1' }),
                        },
                    },
                },
                {
                    provide: Router,
                    useValue: {
                        url: '/dashboard/match-results/1',
                        navigate: jasmine.createSpy(),
                    },
                },
                {
                    provide: MatchRosterCheckStore,
                    useValue: {
                        load: jasmine.createSpy(),
                        data: signal({ match }),
                    },
                },
                {
                    provide: MatchRosterApi,
                    useValue: {
                        getManualEvents: () => of([]),
                        createManualEvent: jasmine.createSpy(),
                    },
                },
            ],
        });
        component = TestBed.runInInjectionContext(
            () => new MatchResultTeamsComponent(),
        );
    });

    it('allows retrying a failed event request before displaying the score', () => {
        const api = TestBed.inject(MatchRosterApi);
        spyOn(api, 'getManualEvents').and.returnValues(
            throwError(() => new Error('offline')),
            of([]),
        );
        component.loadEvents();
        expect(component.eventsLoadFailed).toBeTrue();
        component.loadEvents();
        expect(component.eventsLoadFailed).toBeFalse();
        expect(component.isLoadingEvents).toBeFalse();
    });

    it('reconciles simultaneous work without duplicating the goal and retains a successful save on refresh failure', () => {
        const api = TestBed.inject(MatchRosterApi);
        const first = {
            id: 1,
            matchId: 1,
            eventType: 'goal',
            teamId: 10,
            playerId: 4,
            minute: 5,
            half: 1,
        } as const;
        const second = { ...first, id: 2, teamId: 20, playerId: 5, minute: 6 };
        const third = { ...first, id: 3, minute: 8 };
        (api.createManualEvent as jasmine.Spy).and.returnValues(
            of(second),
            of(third),
        );
        spyOn(api, 'getManualEvents').and.returnValues(
            of([first, second]),
            throwError(() => new Error('offline')),
            of([first, second, third]),
        );
        component.addEvent(second);
        expect(component.events).toEqual([first, second]);
        expect(component.homeScore).toBe(1);
        expect(component.awayScore).toBe(1);
        component.addEvent(third);
        expect(component.refreshFailed).toBeTrue();
        expect(component.eventsLoadFailed).toBeFalse();
        expect(component.homeScore).toBe(2);
        component.loadEvents(true);
        expect(component.refreshFailed).toBeFalse();
        expect(api.createManualEvent).toHaveBeenCalledTimes(2);
    });

    it('shows the official result of a finished match even if there are no goal events', () => {
        Object.assign(match, {
            status: 'finished',
            resolutionType: 'technical',
            homeScore: 5,
            awayScore: 0,
        });
        Object.defineProperty(component, 'isCorrectionMode', { value: true });
        expect(component.homeScore).toBe(5);
        expect(component.awayScore).toBe(0);
        expect(component.scoreLocked).toBeTrue();
        match['resolutionType'] = 'regular_time';
        expect(component.scoreLocked).toBeFalse();
    });

    function homeGoals(count: number) {
        component.events = Array.from({ length: count }, (_, i) => ({
            id: i + 1,
            matchId: 1,
            teamId: 10,
            eventType: 'goal' as const,
            minute: i + 1,
            half: 1 as const,
            isCancelled: false,
        }));
    }

    it('requires penalties for 2:0 in the return leg after a 0:2 first leg', () => {
        homeGoals(2);
        expect(component.homeScore).toBe(2);
        expect(component.requiresPenaltyShootout).toBeTrue();
    });
    it('does not request penalties for a drawn return match with a non-tied aggregate', () => {
        expect(component.requiresPenaltyShootout).toBeFalse();
    });
    it('does not offer penalties without an official first-leg result', () => {
        homeGoals(2);
        match['knockoutTie'].firstLegOfficial = false;
        expect(component.requiresPenaltyShootout).toBeFalse();
    });
    it('uses extra-time goals in deciding whether the aggregate requires penalties', () => {
        homeGoals(2);
        match['extraTimeEnabled'] = true;
        expect(component.requiresExtraTime).toBeTrue();
        expect(component.requiresPenaltyShootout).toBeTrue();
        component.extraAwayScore = 1;
        expect(component.requiresPenaltyShootout).toBeFalse();
    });
});
