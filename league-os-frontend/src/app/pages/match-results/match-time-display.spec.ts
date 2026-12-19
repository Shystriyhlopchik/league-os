import { DatePipe } from '@angular/common';
import { signal, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MatchServiceMatch } from '../../entities/match-service/model/match-service.types';
import { EditingProtocolPageComponent } from '../editing-protocol/editing-protocol-page.component';
import { EditingProtocolStore } from '../editing-protocol/editing-protocol.store';
import { MatchResultsComponent } from './match-results.component';
import { MatchResultsStore } from './match-results.store';

// The API returns local schedule times without an offset, just like the public calendar.
// An explicit UTC pipe argument must not convert those local times again.
for (const page of [
    {
        name: 'Manual results',
        component: MatchResultsComponent,
        store: MatchResultsStore,
    },
    {
        name: 'Finished protocol editing',
        component: EditingProtocolPageComponent,
        store: EditingProtocolStore,
    },
]) {
    describe(`${page.name}: schedule time display`, () => {
        const times = ['09:00', '09:45', '10:30', '11:15', '00:15'];
        const dateSelector = '.fixture time';
        let values: MatchServiceMatch[];
        let element: HTMLElement;
        let dateTransform: jasmine.Spy;

        beforeEach(async () => {
            values = times.map((time, i) => ({
                id: i + 1,
                tournamentId: 1,
                tournamentName: 'Кубок',
                ...(page.store === MatchResultsStore
                    ? {
                          protocol: {
                              approvedRosters: 0,
                              eventCount: 0,
                              homeScore: 0,
                              awayScore: 0,
                          },
                      }
                    : {}),
                status:
                    page.store === EditingProtocolStore
                        ? 'finished'
                        : 'scheduled',
                matchDatetime: `2026-11-22T${time}:00`,
                homeScore: 0,
                awayScore: 0,
                homeTeam: { id: 1, name: 'Водоканал' },
                awayTeam: { id: 2, name: 'Соляное' },
            }));
            const store = {
                matches: signal(values),
                isLoading: signal(false),
                error: signal(null),
                isEmpty: () => false,
                loadMatches: jasmine.createSpy('loadMatches'),
            };
            const component = page.component as Type<unknown>;
            await TestBed.configureTestingModule({
                imports: [component],
                providers: [provideRouter([])],
            })
                .overrideComponent(component, {
                    set: {
                        providers: [{ provide: page.store, useValue: store }],
                    },
                })
                .compileComponents();
            dateTransform = spyOn(
                DatePipe.prototype,
                'transform',
            ).and.callThrough();
            const fixture = TestBed.createComponent(component);
            fixture.detectChanges();
            element = fixture.nativeElement;
        });

        it('shows the exact kick-off times from the calendar, without a three-hour shift', () => {
            const dates = [...element.querySelectorAll(dateSelector)];
            expect(dates.length).toBe(times.length);
            dates.forEach((date, i) =>
                expect(date.textContent).toContain(times[i]),
            );
        });

        it('does not force a timezone conversion, even when tests run in UTC', () => {
            expect(dateTransform).toHaveBeenCalled();
            for (const args of dateTransform.calls.allArgs()) {
                expect(args[2]).toBeUndefined();
            }
        });

        it('keeps an early kick-off on the scheduled day, without changing source dates', () => {
            const dates = element.querySelectorAll(dateSelector);

            expect(
                dates[4].closest('section')?.querySelector('h2')?.textContent,
            ).toContain('22 November 2026');
            expect(dates[4].getAttribute('aria-label')).toBe(
                '22 November, 00:15',
            );
            expect(values.map((match) => match.matchDatetime)).toEqual(
                times.map((time) => `2026-11-22T${time}:00`),
            );
        });
    });
}
