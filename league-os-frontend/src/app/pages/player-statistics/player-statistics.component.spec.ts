import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient } from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
    ActivatedRoute,
    convertToParamMap,
    provideRouter,
} from '@angular/router';
import { of } from 'rxjs';
import { PlayerStatisticsComponent } from './player-statistics.component';

describe('Individual statistics', () => {
    let fixture: ComponentFixture<PlayerStatisticsComponent>;
    let page: PlayerStatisticsComponent;
    let host: HTMLElement;
    let http: HttpTestingController;
    const editions = [
        { id: 10, name: 'Зима', played: 0 },
        { id: 6, name: 'Лето', played: 20 },
        { id: 3, name: 'Весна', played: 15 },
    ];
    const players = Array.from({ length: 28 }, (_, i) => ({
        playerId: i + 1,
        name: i === 0 ? 'Пётр Карпов' : 'Игрок ' + i,
        photoUrl: '/players/' + i + '.jpg',
        position: i ? 'GK' : 'FW',
        positionName: i ? 'Вратарь' : 'Нападающий',
        team: {
            id: i ? 4 : 5,
            name: i ? 'Маяк' : 'Факел',
            logoUrl: '/team.png',
        },
        ovr: 70 + i,
        matches: 8,
        goals: 27 - i,
        assists: i,
        goalContributions: 27,
        yellowCards: +!!i,
        redCards: 0,
    }));
    const data = {
        tournamentId: 6,
        players,
        groups: [
            {
                id: 8,
                name: 'Группа A',
                rows: [
                    {
                        playerId: 1,
                        team: players[0].team,
                        matches: 3,
                        goals: 2,
                        assists: 0,
                        goalContributions: 2,
                        yellowCards: 0,
                        redCards: 0,
                    },
                ],
            },
        ],
    };
    const request = (path: string) =>
        http.expectOne((r) => r.url.endsWith(path));
    const start = () => {
        request('/tournaments/active').flush({ id: 10 });
        request('/10/statistics-editions').flush(editions);
        fixture.detectChanges();
        return request('/players/statistics/tournament/6');
    };
    const load = () => {
        start().flush(data);
        fixture.detectChanges();
    };
    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [PlayerStatisticsComponent],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideRouter([]),
                provideLocationMocks(),
                {
                    provide: ActivatedRoute,
                    useValue: {
                        queryParamMap: of(
                            convertToParamMap({
                                tournament: '6',
                                sort: 'assists',
                            }),
                        ),
                    },
                },
            ],
        });
        http = TestBed.inject(HttpTestingController);
        fixture = TestBed.createComponent(PlayerStatisticsComponent);
        page = fixture.componentInstance;
        host = fixture.nativeElement;
        fixture.detectChanges();
    });
    afterEach(() => http.verify());
    it('opens the tournament and metric from home, sorts in both directions and links profiles', () => {
        load();
        expect(page.rows()[0].playerId).toBe(28);
        expect(host.querySelectorAll('tbody tr').length).toBe(25);
        host.querySelector<HTMLButtonElement>('.more')!.click();
        fixture.detectChanges();
        expect(host.querySelectorAll('tbody tr').length).toBe(28);
        const replace = spyOn(
            TestBed.inject(Location),
            'replaceState',
        ).and.callThrough();
        host.querySelector<HTMLButtonElement>('th.assists button')!.click();
        fixture.detectChanges();
        expect(page.rows()[0].playerId).toBe(1);
        expect(replace.calls.mostRecent().args.slice(0, 2)).toEqual([
            '/statistics/players',
            'tournament=6&sort=assists&direction=asc',
        ]);
        expect(host.querySelector('tbody .name a')?.getAttribute('href')).toBe(
            '/team/5/players/1',
        );
        expect(host.querySelector('tbody .name img')?.getAttribute('src')).toBe(
            '/players/0.jpg',
        );
        expect(host.querySelector('tbody .team img')?.getAttribute('src')).toBe(
            '/team.png',
        );
        expect(page.visible().length).toBe(25);
    });
    it('limits the teams and stats to a group, preserving the tournament OVR', () => {
        load();
        page.team.set(4);
        page.chooseGroup('8');
        expect(page.team()).toBe(0);
        expect(page.teams().map((t) => t.id)).toEqual([5]);
        expect(page.rows()[0]).toEqual(
            jasmine.objectContaining({
                playerId: 1,
                matches: 3,
                goals: 2,
                ovr: 70,
            }),
        );
        page.reset();
        expect(page.rows().length).toBe(28);
    });
    it('combines team, position and a case-insensitive name search, and resets empty results', () => {
        load();
        page.search.set(' карп ПЕТР ');
        page.team.set(5);
        page.position.set('FW');
        expect(page.rows().length).toBe(1);
        page.position.set('GK');
        fixture.detectChanges();
        expect(host.textContent).toContain('Игроки не найдены');
        host.querySelector<HTMLButtonElement>('.reset')!.click();
        expect(page.rows().length).toBe(28);
    });
    it('cancels the old request and never substitutes another tournament for an empty selection', () => {
        const old = start();
        page.choose('10');
        fixture.detectChanges();
        expect(old.cancelled).toBeTrue();
        expect(host.textContent).toContain('Пока нет статистики');
        expect(host.querySelector('table')).toBeNull();
    });
    it('recovers from an API failure', () => {
        start().flush({}, { status: 500, statusText: 'Unavailable' });
        fixture.detectChanges();
        expect(host.querySelector('[role=alert]')).not.toBeNull();
        page.retry();
        fixture.detectChanges();
        load();
        expect(page.rows().length).toBe(28);
    });
});
