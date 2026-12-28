import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
    ActivatedRoute,
    convertToParamMap,
    provideRouter,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import { MatchApi } from '../../../../entities/match/api/match.api';
import { MatchProtocolEvent } from '../../../../entities/match/model/match-protocol.types';
import { PlayerCardsApi } from '../../../../entities/player-card/api/player-cards.api';
import {
    arrangeMarkers,
    protocolTimeline,
} from '../../model/protocol-timeline';
import { MatchViewProtocolPageComponent } from './match-view-protocol-page.component';

const home = { id: 1, name: 'Олимп', shortName: 'Олимп', score: 2 };
const away = { id: 2, name: 'Маяк', shortName: 'Маяк', score: 1 };
const player = {
    id: 23,
    matchRosterPlayerId: 7,
    lastName: 'Миронов',
    firstName: 'Иван',
    middleName: null,
    photoUrl: 'uploads/player.jpg',
    shirtNumber: 8,
};
function goal(
    id: number,
    minute: number | null,
    team = home,
): MatchProtocolEvent {
    return {
        id,
        minute,
        team,
        player,
        type: 'goal',
        half: 1,
        addedMinute: null,
        second: null,
        description: null,
        assistPlayer: null,
        secondaryPlayer: null,
    };
}

describe('Public protocol timeline', () => {
    it('uses the game duration and keeps a scheduled match empty', () => {
        const timeline = protocolTimeline([], 2, 60);
        expect(timeline.ticks).toEqual([0, 15, 30, 45, 60]);
        expect(timeline.length).toBe(60);
        expect(timeline.moments).toEqual([]);
    });
    it('uses the final whistle and keeps stoppage time distinct', () => {
        const { length, moments } = protocolTimeline(
            [
                goal(1, 20),
                { ...goal(2, 20), addedMinute: 2 },
                { ...goal(3, 40), type: 'match_finished' },
                goal(4, null),
            ],
            2,
            60,
        );
        expect(length).toBe(40);
        expect(moments.map((m) => m.time)).toEqual(['20′', '20+2′', '40′']);
        expect(moments.map((m) => m.percent)).toEqual([50, 50, 100]);
    });
    it('groups the same minute per team and half and moves near markers to separate lanes', () => {
        const { moments } = protocolTimeline(
            [
                goal(1, 6),
                goal(2, 6),
                goal(3, 6, away),
                { ...goal(4, 6), half: 2 },
                goal(5, 7),
            ],
            2,
        );
        expect(moments[0].events.length).toBe(2);
        const layout = arrangeMarkers(moments, 700);
        expect(layout.above).toBe(3);
        expect(layout.below).toBe(1);
        expect(layout.markers.map((m) => m.lane)).toEqual([0, 0, 1, 2]);
    });
});

describe('MatchViewProtocolPageComponent', () => {
    const cards = jasmine.createSpy('cards');
    const protocol = jasmine.createSpy('protocol');
    const params = convertToParamMap({ matchId: 194 });
    const data = {
        match: {
            id: 194,
            homeTeam: home,
            awayTeam: away,
            status: 'finished',
            durationMinutes: 60,
            tournament: {
                id: 10,
                name: 'Лига',
                competition: { name: 'Кубок' },
                season: { name: 'Зима' },
            },
        },
        events: [goal(1, 12), goal(2, 14, away)],
        rosters: { home: [player], away: [] },
    };
    beforeEach(() => {
        protocol.and.returnValue(of(data));
        cards.and.returnValue(
            of({
                tournamentName: 'Летняя лига',
                players: [{ playerId: 23, ratings: { ovr: 92 } }],
            }),
        );
        TestBed.configureTestingModule({
            imports: [MatchViewProtocolPageComponent],
            providers: [
                provideHttpClient(), provideHttpClientTesting(),
                provideRouter([]),
                {
                    provide: ActivatedRoute,
                    useValue: {
                        paramMap: of(params),
                        snapshot: { paramMap: params },
                    },
                },
                { provide: MatchApi, useValue: { getProtocol: protocol } },
                {
                    provide: PlayerCardsApi,
                    useValue: { getTournamentCards: cards },
                },
            ],
        });
    });
    it('shows player photos in the log and links the roster to the tournament card by player ID', () => {
        const f = TestBed.createComponent(MatchViewProtocolPageComponent);
        f.detectChanges();
        const root = f.nativeElement as HTMLElement;
        expect(
            root.querySelector('.participant img')?.getAttribute('src'),
        ).toBe('/uploads/player.jpg');
        f.componentInstance.selectTab('rosters');
        f.detectChanges();
        expect(root.querySelector('.roster img')?.getAttribute('src')).toBe(
            '/uploads/player.jpg',
        );
        expect(root.querySelector('.ovr b')?.textContent).toBe('92');
        expect(root.querySelector('.source')?.textContent).toContain(
            'Летняя лига',
        );
        expect(cards).toHaveBeenCalledWith(10, { previousIfEmpty: true });
    });
    it('plays, pauses and resets the event selection', fakeAsync(() => {
        const f = TestBed.createComponent(MatchViewProtocolPageComponent);
        const page = f.componentInstance;
        page.mobile.set(false);
        f.detectChanges();
        page.toggleReplay();
        expect(page.selected()?.id).toBe(1);
        tick(2600);
        expect(page.selected()?.id).toBe(2);
        page.toggleReplay();
        tick(2700);
        expect(page.selected()?.id).toBe(2);
        page.selectTab('events');
        expect(page.selected()).toBeNull();
        page.toggleReplay();
        tick(5200);
        expect(page.playing()).toBeFalse();
        expect(page.selected()).toBeNull();
    }));
    it('omits the mobile chart, retains all events and switches mobile teams', () => {
        const f = TestBed.createComponent(MatchViewProtocolPageComponent);
        const page = f.componentInstance;
        page.mobile.set(true);
        f.detectChanges();
        const root = f.nativeElement as HTMLElement;
        expect(root.querySelector('.timeline')).toBeNull();
        expect(root.querySelectorAll('.log article').length).toBe(2);
        page.selectTab('rosters');
        f.detectChanges();
        root.querySelectorAll('.switch button')
            .item(1)
            .dispatchEvent(new MouseEvent('click'));
        f.detectChanges();
        expect(
            root
                .querySelector('.roster:not([hidden])')
                ?.getAttribute('aria-label'),
        ).toBe('Маяк');
    });
    it('opens the lineup when there are no events, even if cards fail', () => {
        protocol.and.returnValue(of({ ...data, events: [] }));
        cards.and.returnValue(throwError(() => new Error('offline')));
        const f = TestBed.createComponent(MatchViewProtocolPageComponent);
        f.detectChanges();
        expect(f.componentInstance.activeTab()).toBe('rosters');
        expect(f.nativeElement.querySelector('.ovr b').textContent).toBe('—');
        expect(f.componentInstance.store.error()).toBeFalse();
    });
});
