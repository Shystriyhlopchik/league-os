import { provideHttpClient } from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HomeStatisticsComponent } from './home-statistics.component';

describe('HomeStatisticsComponent', () => {
    let fixture: ComponentFixture<HomeStatisticsComponent>;
    let page: HomeStatisticsComponent;
    let http: HttpTestingController;
    let host: HTMLElement;
    const past = {
        id: 6,
        name: 'Лето',
        played: 34,
        goals: 100,
        finished: true,
    };
    const active = {
        id: 10,
        name: 'Зима',
        played: 0,
        goals: 0,
        finished: false,
    };
    const homeTeam = { id: 1, name: 'Спутник', logoUrl: 'uploads/teams/1.png' };
    const awayTeam = { id: 2, name: 'Квартал' };
    const standings = {
        stages: [
            {
                type: 'group_stage',
                name: 'Этап',
                bracket: { matches: [] },
                groups: [homeTeam, awayTeam].map((team, i) => ({
                    name: 'Группа ' + (i ? 'B' : 'A'),
                    standings: [
                        {
                            team,
                            position: 1,
                            played: 1,
                            goalDifference: 2,
                            points: 3,
                        },
                    ],
                })),
            },
            {
                type: 'knockout',
                name: 'Финал',
                groups: [],
                bracket: {
                    matches: [
                        {
                            id: 184,
                            roundType: 'final',
                            homeTeam,
                            awayTeam,
                            status: 'finished',
                            winnerTeamId: 1,
                            regularTime: { home: 2, away: 2 },
                            penalties: { home: 4, away: 3 },
                        },
                    ],
                },
            },
        ],
    };
    const entries = Array.from({ length: 10 }, (_, i) => ({
        position: i + 1,
        value: 10 - i,
        team: homeTeam,
        matches: 4,
        goals: 9 - i,
        assists: 1,
        player: {
            id: i + 1,
            name: 'Иван Петров',
            photoUrl: i === 0 ? '/uploads/players/1.jpg' : null,
        },
    }));
    const players = {
        leaderboards: {
            goalContributions: entries,
            goals: entries.slice(0, 2),
            assists: [],
        },
    };
    const request = (suffix: string) =>
        http.expectOne((r) => r.url.endsWith(suffix));
    const start = (list = [active, past]) => {
        request('/10/statistics-editions').flush(list);
        fixture.detectChanges();
    };
    const finish = (id = 6) => {
        request('/' + id + '/public-view').flush(standings);
        const leaders = request('/' + id + '/player-leaders');
        expect(leaders.request.params.get('limit')).toBe('10');
        expect(leaders.request.params.has('groupId')).toBeFalse();
        leaders.flush(players);
        fixture.detectChanges();
    };
    const click = (label: string) => {
        const btn = Array.from(host.querySelectorAll('button')).find(
            (b) => b.textContent?.trim() === label,
        );
        expect(btn).withContext(label).toBeDefined();
        btn!.click();
        fixture.detectChanges();
    };
    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [HomeStatisticsComponent],
            providers: [
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
            ],
        });
        fixture = TestBed.createComponent(HomeStatisticsComponent);
        http = TestBed.inject(HttpTestingController);
        host = fixture.nativeElement;
        page = fixture.componentInstance;
        fixture.componentRef.setInput('tournamentId', 10);
        fixture.detectChanges();
    });
    afterEach(() => http.verify());
    it('shows previous results, supports an empty current tournament and switches back', () => {
        start();
        finish();
        expect(host.textContent).toContain('Прошлый турнир');
        expect(host.textContent).toContain('2,94');
        expect(host.querySelector('.winner a')?.textContent?.trim()).toBe(
            'Спутник',
        );
        page.choose('10');
        fixture.detectChanges();
        expect(host.textContent).toContain('Пока нет результатов');
        expect(host.querySelector('table')).toBeNull();
        click('К итогам прошлого турнира');
        finish();
        expect(page.selected()?.id).toBe(6);
    });
    it('loads current results first and cancels stale tournament requests', () => {
        start([{ ...active, played: 1 }, past]);
        const old = request('/10/public-view');
        const leaders = request('/10/player-leaders');
        page.choose('6');
        fixture.detectChanges();
        expect(old.cancelled).toBeTrue();
        expect(leaders.cancelled).toBeTrue();
        finish();
    });
    it('switches groups and metrics independently and links to the final protocol', () => {
        start();
        finish();
        click('B');
        expect(host.querySelector('tbody')?.textContent).toContain('Квартал');
        expect(page.shown().length).toBe(5);
        click('Показать топ-10');
        expect(host.querySelectorAll('.people tbody tr').length).toBe(10);
        click('Голы');
        expect(
            host.querySelector('.leader-actions a')?.getAttribute('href'),
        ).toBe('/statistics/players?tournament=6&sort=goals');
        expect(page.expanded()).toBeFalse();
        expect(page.shown().length).toBe(2);
        click('Пасы');
        expect(host.textContent).toContain('пока нет данных');
        click('Показать плей-офф');
        expect(
            host.querySelector('a[href="/matches/184/protocol"]')?.textContent,
        ).toContain('4 : 3');
        click('К таблице');
        expect(page.table()?.short).toBe('B');
    });
    it('uses the team and player image URLs, with initials when missing or broken', () => {
        start();
        finish();
        const badge = host.querySelector('a[href="/team/1"].name img');
        const photo = host.querySelector('a[href="/team/1/players/1"] img');
        expect(badge?.getAttribute('src')).toBe('/uploads/teams/1.png');
        expect(photo?.getAttribute('src')).toBe('/uploads/players/1.jpg');
        photo!.dispatchEvent(new Event('error'));
        fixture.detectChanges();
        expect(
            host.querySelector('.people .portrait')?.textContent?.trim(),
        ).toBe('ИП');
        click('B');
        expect(
            host
                .querySelector('tbody app-statistics-image')
                ?.textContent?.trim(),
        ).toBe('КВ');
    });
    it('keeps standings visible if the leaderboard fails', () => {
        start();
        request('/6/public-view').flush(standings);
        request('/6/player-leaders').flush(
            {},
            { status: 500, statusText: 'Unavailable' },
        );
        fixture.detectChanges();
        expect(host.textContent).toContain('Не удалось загрузить лидеров');
        expect(host.querySelector('tbody')?.textContent).toContain('Спутник');
    });
    it('does not request empty leaderboards before any results', () => {
        start([active]);
        expect(host.textContent).toContain('Пока нет результатов');
        expect(host.querySelector('select')).toBeNull();
    });
});
