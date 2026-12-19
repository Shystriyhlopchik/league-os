import { of, throwError } from 'rxjs';
import { MatchResultTeamsComponent } from './match-result-teams.component';

describe('Manual protocol event retries', () => {
    const goal = {
        teamId: 1,
        playerId: 9,
        eventType: 'goal',
        half: 1,
        minute: 10,
    } as const;
    const setup = () => {
        const api = {
            getFinishedMatchEvents: () => of([{ id: 17, half: 1, minute: 10 }]),
            createFinishedMatchEvent: jasmine
                .createSpy('create')
                .and.returnValue(
                    throwError(() => ({
                        error: { message: 'Связь прервалась' },
                    })),
                ),
        };
        const component: MatchResultTeamsComponent = Object.assign(
            Object.create(MatchResultTeamsComponent.prototype),
            {
                deletingEventId: null,
                isSavingEvent: false,
                events: [],
                matchId: 7,
                isCorrectionMode: true,
                rosterApi: api,
                notifications: { success: jasmine.createSpy('success') },
                resetPenaltyShootoutForm: () => {},
                store: { load: () => {} },
            },
        );
        return { component, api };
    };
    it('reuses the same UUID after a lost response and allocates a fresh UUID for the next event', () => {
        const { component, api } = setup();
        component.addEvent(goal);
        const first =
            api.createFinishedMatchEvent.calls.mostRecent().args[1]
                .clientEventId;
        component.addEvent(goal);
        expect(
            api.createFinishedMatchEvent.calls.mostRecent().args[1]
                .clientEventId,
        ).toBe(first);
        api.createFinishedMatchEvent.and.returnValue(
            of({ id: 17, half: 1, minute: 10 }),
        );
        component.addEvent(goal);
        component.addEvent(goal);
        expect(
            api.createFinishedMatchEvent.calls.mostRecent().args[1]
                .clientEventId,
        ).not.toBe(first);
        expect(component.events.length).toBe(1);
    });
    it('does not reuse an old UUID when the organizer changes the event details after an error', () => {
        const { component, api } = setup();
        component.addEvent(goal);
        const first =
            api.createFinishedMatchEvent.calls.mostRecent().args[1]
                .clientEventId;
        component.addEvent({ ...goal, minute: 11 });
        expect(
            api.createFinishedMatchEvent.calls.mostRecent().args[1]
                .clientEventId,
        ).not.toBe(first);
    });
});
