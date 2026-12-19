import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MatchServiceApi } from '../../entities/match-service/api/match-service.api';
import { OverdueMatch } from '../../entities/match-service/model/match-service.types';
import { MatchResultsComponent } from './match-results.component';

describe('Manual match results list', () => {
    function game(
        id: number,
        approvedRosters: number,
        eventCount = 0,
    ): OverdueMatch {
        return {
            id,
            tournamentId: id === 3 ? 2 : 1,
            tournamentName: id === 3 ? 'Кубок' : 'Лига',
            matchDatetime:
                id === 3 ? '2026-12-18T19:00:00' : '2026-12-19T17:00:00',
            homeTeam: { id: 1, name: id === 2 ? 'Орёл' : 'Маяк' },
            awayTeam: { id: 2, name: 'Олимп' },
            homeScore: 0,
            awayScore: 0,
            status: 'scheduled',
            protocol: {
                approvedRosters,
                eventCount,
                homeScore: eventCount,
                awayScore: 0,
            },
            round: 'Тур ' + id,
            venue: id === 3 ? undefined : { id: 1, name: 'Юность' },
        };
    }

    function setup() {
        const api = jasmine
            .createSpy()
            .and.returnValue(of([game(1, 2, 1), game(2, 2), game(3, 0)]));
        TestBed.configureTestingModule({
            imports: [MatchResultsComponent],
            providers: [
                provideRouter([]),
                {
                    provide: MatchServiceApi,
                    useValue: { getOverdueMatches: api },
                },
            ],
        });
        const fixture = TestBed.createComponent(MatchResultsComponent);
        const root = fixture.nativeElement as HTMLElement;
        const rows = () => [
            ...root.querySelectorAll<HTMLAnchorElement>('.fixture'),
        ];
        const click = (name: string) => {
            [...root.querySelectorAll('button')]
                .find((button) => button.textContent?.includes(name))!
                .click();
            fixture.detectChanges();
        };
        return { api, root, rows, click, fixture };
    }

    it('groups by calendar day and links each status to the correct match', () => {
        const { fixture, root, rows, click } = setup();
        fixture.detectChanges();
        expect(root.querySelectorAll('section').length).toBe(2);
        expect(rows()[0].textContent).toContain('1 : 0');
        expect(rows()[1].querySelector('.score')).toBeNull();
        expect(rows()[2].textContent).toContain('Место не указано');
        for (const [index, label] of [
            'Черновики',
            'К вводу',
            'Проверить составы',
        ].entries()) {
            click(label);
            expect(rows().map((row) => row.getAttribute('href'))).toEqual([
                '/dashboard/match-results/' + (index + 1),
            ]);
        }
    });

    it('combines tournament and normalized text filters and resets an empty search', () => {
        const { fixture, root, rows, click } = setup();
        fixture.detectChanges();
        const input = root.querySelector('input')!;
        input.value = '  ОРЕЛ   юность  ';
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
        expect(rows().length).toBe(1);
        expect(rows()[0].textContent).toContain('Орёл');
        const select = root.querySelector('select')!;
        select.value = '2';
        select.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        expect(rows().length).toBe(0);
        click('Сбросить фильтры');
        expect(rows().length).toBe(3);
        expect(input.value).toBe('');
        expect(select.value).toBe('0');
    });

    it('distinguishes a failed load from an empty list and allows retry', () => {
        const { api, root, click, fixture, rows } = setup();
        api.and.returnValues(
            throwError(() => new Error('offline')),
            of([]),
            of([game(4, 1)]),
        );
        fixture.detectChanges();
        expect(root.querySelector('[role=alert]')).toBeTruthy();
        click('Повторить');
        expect(root.textContent).toContain('Нет матчей для ввода результата');
        click('Обновить');
        expect(rows()[0].textContent).toContain('Составы 1/2');
    });
});
