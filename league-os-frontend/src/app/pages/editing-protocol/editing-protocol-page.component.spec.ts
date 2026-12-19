import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MatchServiceApi } from '../../entities/match-service/api/match-service.api';
import { FinishedMatch } from '../../entities/match-service/model/match-service.types';
import { EditingProtocolPageComponent } from './editing-protocol-page.component';

describe('Finished protocols', () => {
    const draw: FinishedMatch = {
        id: 8,
        tournamentId: 1,
        tournamentName: 'Кубок',
        status: 'finished',
        matchDatetime: '2026-07-23T17:10:00',
        round: 'final:FINAL',
        homeTeam: { id: 1, name: 'Орёл' },
        awayTeam: { id: 2, name: 'Маяк' },
        homeScore: 0,
        awayScore: 0,
    };
    const matches: FinishedMatch[] = [
        draw,
        {
            ...draw,
            id: 9,
            resolutionType: 'penalties',
            penalties: { home: 0, away: 3 },
        },
        {
            ...draw,
            id: 10,
            resolutionType: 'technical',
            tournamentId: 2,
            tournamentName: 'Лига',
            homeScore: 5,
            matchDatetime: '2026-07-22T13:00:00',
        },
    ];

    function setup() {
        const getFinishedMatches = jasmine
            .createSpy()
            .and.returnValue(of(matches));
        TestBed.configureTestingModule({
            imports: [EditingProtocolPageComponent],
            providers: [
                provideRouter([]),
                { provide: MatchServiceApi, useValue: { getFinishedMatches } },
            ],
        });
        const fixture = TestBed.createComponent(EditingProtocolPageComponent);
        const root = fixture.nativeElement as HTMLElement;
        const rows = () => [
            ...root.querySelectorAll<HTMLAnchorElement>('.fixture'),
        ];
        function click(name: string) {
            [...root.querySelectorAll('button')]
                .find((b) => b.textContent?.includes(name))!
                .click();
            fixture.detectChanges();
        }
        function change(selector: string, value: string) {
            const field = root.querySelector<HTMLInputElement>(selector)!;
            field.value = value;
            field.dispatchEvent(
                new Event(field.type === 'search' ? 'input' : 'change'),
            );
            fixture.detectChanges();
        }
        return { fixture, root, rows, click, change, getFinishedMatches };
    }

    it('links to corrections and separates official scores from shootouts', () => {
        const { fixture, root, rows, click } = setup();
        fixture.detectChanges();
        expect(root.querySelectorAll('section').length).toBe(2);
        expect(rows()[0].textContent).toContain('0 : 0');
        expect(rows()[0].textContent).toContain('Финал');
        expect(rows()[0].textContent).not.toContain('final:FINAL');
        click('Победа гостей');
        expect(rows().length).toBe(1);
        expect(rows()[0].getAttribute('href')).toBe(
            '/dashboard/editing-protocol/9',
        );
        expect(rows()[0].textContent).toContain('Пен. 0:3');
        expect(rows()[0].querySelector('.score')!.textContent).toContain(
            '0 : 0',
        );
        click('Ничьи');
        expect(rows().length).toBe(1);
        click('Победа хозяев');
        expect(rows()[0].textContent).toContain('5 : 0');
    });

    it('combines date, tournament and search and allows resetting a missing result', () => {
        const { fixture, rows, click, change, root } = setup();
        fixture.detectChanges();
        change('input[type=search]', 'ОРЕЛ финал');
        change('input[type=date]', '2026-07-23');
        expect(rows().length).toBe(2);
        change('select', '2');
        expect(rows().length).toBe(0);
        click('Сбросить фильтры');
        expect(rows().length).toBe(3);
        expect(
            root.querySelector<HTMLInputElement>('input[type=date]')!.value,
        ).toBe('');
    });

    it('distinguishes errors from empty data and reloads the finished list', () => {
        const { fixture, getFinishedMatches, click, root, rows } = setup();
        getFinishedMatches.and.returnValues(
            throwError(() => new Error('offline')),
            of([]),
            of(matches),
        );
        fixture.detectChanges();
        expect(root.querySelector('[role=alert]')).toBeTruthy();
        click('Повторить');
        expect(root.textContent).toContain('Нет завершённых матчей');
        click('Обновить');
        expect(rows().length).toBe(3);
    });
});
