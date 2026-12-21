import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MatchesSliderComponent } from './matches-slider.component';
import { MatchesSliderStore } from '../model/matches-slider.store';
import { MatchCardVm } from '../../../entities/match/model/match-card.vm';

describe('MatchesSliderComponent community scope', () => {
    let fixture: ComponentFixture<MatchesSliderComponent>;
    let store: {
        matches: ReturnType<typeof signal<MatchCardVm[]>>;
        isLoading: ReturnType<typeof signal<boolean>>;
        isEmpty: ReturnType<typeof signal<boolean>>;
        error: ReturnType<typeof signal<string | null>>;
        loadActiveCommunity: jasmine.Spy;
    };
    beforeEach(async () => {
        store = {
            matches: signal<MatchCardVm[]>([]),
            isLoading: signal(false),
            isEmpty: signal(true),
            error: signal<string | null>(null),
            loadActiveCommunity: jasmine.createSpy(),
        };
        await TestBed.configureTestingModule({
            imports: [MatchesSliderComponent],
            providers: [provideRouter([])],
        })
            .overrideComponent(MatchesSliderComponent, {
                set: {
                    providers: [
                        { provide: MatchesSliderStore, useValue: store },
                    ],
                },
            })
            .compileComponents();
        fixture = TestBed.createComponent(MatchesSliderComponent);
    });
    it('loads the default community independently of the selected active tournament', () => {
        fixture.detectChanges();
        expect(store.loadActiveCommunity).toHaveBeenCalledWith(undefined);
    });
    it('reloads the feed for an explicitly selected community', () => {
        fixture.componentRef.setInput('communityId', 7);
        fixture.detectChanges();
        expect(store.loadActiveCommunity).toHaveBeenCalledWith(7);
    });
    it('shows the empty current-tournament state instead of old tournament cards', () => {
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain(
            'Пока нет матчей действующих турниров',
        );
        expect(
            fixture.nativeElement.querySelector('swiper-container'),
        ).toBeNull();
    });
    it('shows loading and error states', () => {
        store.isLoading.set(true);
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Загрузка матчей');
        store.isLoading.set(false);
        store.error.set('Не удалось загрузить матчи');
        fixture.detectChanges();
        expect(
            fixture.nativeElement.querySelector('[role=alert]').textContent,
        ).toContain('Не удалось загрузить матчи');
    });
    function game(
        id: number,
        days: number,
        status: MatchCardVm['status'] = 'scheduled',
    ): MatchCardVm {
        const date = new Date();
        date.setDate(date.getDate() + days);
        date.setHours(17, 30, 0, 0);
        return {
            id,
            matchDateTime: date,
            status,
            competitionName: 'Лига',
            seasonYear: date.getFullYear(),
            round: '2',
            homeTeamId: 1,
            homeTeamName: 'Олимп',
            homeTeamLogoUrl: 'brand/logos/mark_white.svg',
            homeTeamScore: 0,
            awayTeamId: 2,
            awayTeamName: 'Маяк',
            awayTeamLogoUrl: '',
            awayTeamScore: 0,
            venueName: null,
        };
    }

    function choose(index: number) {
        fixture.nativeElement
            .querySelectorAll('.filters button')
            [index].click();
        fixture.detectChanges();
    }

    const ids = () =>
        fixture.componentInstance.visible().map((card) => card.match.id);
    it('puts live games first, then future fixtures in chronological order', () => {
        store.matches.set([
            game(1, 2),
            game(2, -1),
            game(3, 1),
            game(4, -1, 'live'),
        ]);
        fixture.detectChanges();
        expect(ids()).toEqual([4, 3, 1]);
        const links = fixture.nativeElement.querySelectorAll('.cards a');
        expect(links[0].getAttribute('href')).toBe('/matches/4/protocol');
        expect(links[0].textContent).toContain('В игре');
        expect(links[1].textContent).toContain('Завтра');
        expect(links[1].textContent).toContain('17:30');
        expect(links[1].textContent).toContain('ОЛ');
    });
    it('defaults to the most recent finished games without losing a goalless draw', () => {
        store.matches.set([
            game(1, -3, 'finished'),
            game(2, -1, 'finished'),
            game(3, -2),
        ]);
        fixture.detectChanges();
        expect(ids()).toEqual([2, 1]);
        expect(
            fixture.nativeElement.querySelector('strong').textContent.trim(),
        ).toBe('0 : 0');
        expect(fixture.nativeElement.textContent).toContain('Протокол');
        choose(2);
        expect(ids()).toEqual([2, 3, 1]);
    });
    it('keeps overdue and undated games out of upcoming and results', () => {
        store.matches.set([
            game(1, -2),
            { ...game(2, 1), matchDateTime: '', postponed: true },
        ]);
        fixture.detectChanges();
        expect(ids()).toEqual([1, 2]);
        expect(fixture.nativeElement.textContent).toContain('Ждём результат');
        expect(fixture.nativeElement.textContent).toContain('Дата уточняется');
        choose(0);
        expect(ids()).toEqual([]);
        expect(fixture.nativeElement.textContent).toContain(
            'пока не назначены',
        );
        choose(1);
        expect(ids()).toEqual([]);
        expect(fixture.nativeElement.textContent).toContain(
            'нет завершённых матчей',
        );
    });
    it('reveals three games at a time and resets the limit on filter change', () => {
        store.matches.set([1, 2, 3, 4, 5, 6, 7].map((i) => game(i, i)));
        fixture.detectChanges();
        expect(ids()).toEqual([1, 2, 3]);
        fixture.nativeElement.querySelector('.more').click();
        fixture.detectChanges();
        expect(ids()).toEqual([1, 2, 3, 4, 5, 6]);
        choose(2);
        expect(ids()).toEqual([1, 2, 3]);
    });
});
