import { provideHttpClient } from '@angular/common/http';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import {
    ComponentFixture,
    fakeAsync,
    TestBed,
    tick,
} from '@angular/core/testing';
import { provideRouter, RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { TournamentsApi } from '../../entities/tournaments/api/tournaments.api';
import { StandingsApi } from '../../entities/standings/api/standings.api';
import { HomeComponent } from './home.component';
import { Tournament } from '../../entities/tournaments/model/tournaments.model';

describe('Yard editorial home', () => {
    let fixture: ComponentFixture<HomeComponent>;
    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [HomeComponent],
            providers: [
                provideHttpClient(),
                provideRouter([]),
                {
                    provide: TournamentsApi,
                    useValue: { getActiveTournament: () => of(null) },
                },
                {
                    provide: StandingsApi,
                    useValue: { getPublicTournamentView: () => of(null) },
                },
            ],
        })
            .overrideComponent(HomeComponent, {
                set: {
                    imports: [RouterLink],
                    schemas: [NO_ERRORS_SCHEMA],
                },
            })
            .compileComponents();
        fixture = TestBed.createComponent(HomeComponent);
        fixture.detectChanges();
    });
    it('uses a real match photo and preserves its attribution', () => {
        const img = fixture.nativeElement.querySelector('.league-intro__photo');
        expect(img.getAttribute('src')).toBe('brand/photos/match-action.jpg');
        expect(img.getAttribute('fetchpriority')).toBe('high');
        expect(fixture.nativeElement.textContent).toContain(
            'IVANOV / GEOMETRIA',
        );
    });
    it('uses text-only public links and typographic separators without decorative arrows', () => {
        expect(
            fixture.nativeElement.querySelector('[appArrowUpRight]'),
        ).toBeNull();
        const primary = fixture.nativeElement.querySelector(
            '.league-intro .home-actions__primary',
        );
        const secondary = fixture.nativeElement.querySelector(
            '.league-intro .home-actions__secondary',
        );
        expect(primary.textContent.trim()).toBe('Расписание матчей');
        expect(primary.getAttribute('href')).toBe('/matches');
        expect(secondary.textContent.trim()).toBe('Турнирная таблица');
        expect(secondary.getAttribute('href')).toBe('/statistics');
        expect(
            fixture.nativeElement.querySelectorAll('.yard-line__separator')
                .length,
        ).toBe(18);
        expect(fixture.nativeElement.textContent).not.toContain('↗');
        const links: HTMLAnchorElement[] = Array.from(
            fixture.nativeElement.querySelectorAll('a'),
        );
        expect(
            links.every((link) => !/[↗→]/.test(link.textContent ?? '')),
        ).toBeTrue();
    });
    it('preserves labelled previous and next photo controls', () => {
        const controls = fixture.nativeElement.querySelector(
            '.league-intro__controls',
        );
        expect(
            controls
                .querySelector('button[aria-label="Предыдущая фотография"]')
                .textContent.trim(),
        ).toBe('←');
        expect(
            controls
                .querySelector('button[aria-label="Следующая фотография"]')
                .textContent.trim(),
        ).toBe('→');
    });
    it('keeps one RTB slot after the story even without an active tournament', () => {
        const story = fixture.nativeElement.querySelector('.yard-story');
        expect(story.nextElementSibling.tagName).toBe('APP-YANDEX-AD');
        expect(
            fixture.nativeElement.querySelectorAll('app-yandex-ad').length,
        ).toBe(1);
        expect(fixture.nativeElement.querySelector('script')).toBeNull();
    });
    it('places the RTB slot immediately before the top five players', () => {
        spyOn(fixture.componentInstance, 'activeTournament').and.returnValue({
            id: 1,
            name: 'Тестовый турнир',
            season: { id: 1 },
        } as Tournament);
        fixture.detectChanges();
        const topFive = fixture.nativeElement.querySelector(
            'app-top-players-ovr',
        );
        expect(topFive).not.toBeNull();
        const stats = fixture.nativeElement.querySelector(
            'app-home-statistics',
        );
        expect(stats.parentElement.firstElementChild).toBe(stats);
        expect(stats.nextElementSibling.tagName).toBe('APP-NEWS-PREVIEW');
        expect(topFive.previousElementSibling.tagName).toBe('APP-YANDEX-AD');
        expect(
            fixture.nativeElement.querySelectorAll('app-yandex-ad').length,
        ).toBe(1);
    });
    it('keeps community match and team navigation without an active tournament', () => {
        expect(
            fixture.nativeElement.querySelector('a[href="/matches"]'),
        ).not.toBeNull();
        expect(
            fixture.nativeElement.querySelector('a[href="/team"]'),
        ).not.toBeNull();
        // The community match slider stays available independently of the rating tournament.
        expect(
            fixture.nativeElement.querySelector(
                '.home-matches app-matches-slider',
            ),
        ).not.toBeNull();
        expect(
            fixture.nativeElement.querySelector('app-top-players-ovr'),
        ).toBeNull();
    });
    it('lets users pause and resume the decorative moving strip', () => {
        const button: HTMLButtonElement =
            fixture.nativeElement.querySelector('.yard-line button');
        button.click();
        fixture.detectChanges();
        expect(button.getAttribute('aria-pressed')).toBe('true');
        expect(
            fixture.nativeElement.querySelector('.yard-line--paused'),
        ).not.toBeNull();
        button.click();
        fixture.detectChanges();
        expect(button.getAttribute('aria-pressed')).toBe('false');
    });
    it('uses two identical groups of unbroken phrases for a seamless loop', () => {
        const groups: HTMLElement[] = [
            ...fixture.nativeElement.querySelectorAll('.yard-line__group'),
        ];
        expect(groups.length).toBe(2);
        expect(groups[0].textContent).toBe(groups[1].textContent);
        expect(groups[0].querySelectorAll('.yard-line__phrase').length).toBe(3);
        expect(
            fixture.nativeElement.querySelector('.yard-line__viewport button'),
        ).toBeNull();
    });
    it('links the community story to teams and player search without an active tournament', () => {
        const story: HTMLElement =
            fixture.nativeElement.querySelector('.yard-story');
        expect(story.getAttribute('aria-labelledby')).toBe(
            story.querySelector('h2')!.id,
        );
        expect(
            Array.from(story.querySelectorAll('a'), (link) => [
                link.textContent?.trim(),
                link.getAttribute('href'),
            ]),
        ).toEqual([
            ['Команды лиги', '/team'],
            ['Найти игрока', '/players'],
        ]);
        expect(story.querySelector('figcaption')?.textContent).toContain(
            'IVANOV / GEOMETRIA',
        );
    });
    it('lazy-loads the editorial image below the fold', () => {
        expect(
            fixture.nativeElement
                .querySelector('.yard-story img')
                .getAttribute('loading'),
        ).toBe('lazy');
    });
    it('shows only the active photo to assistive technology', () => {
        const images: HTMLImageElement[] = [
            ...fixture.nativeElement.querySelectorAll('.league-intro__photo'),
        ];
        expect(images.length).toBe(3);
        expect(
            images.filter((i) => !i.hasAttribute('aria-hidden')).length,
        ).toBe(1);
    });
    it('cycles both ways with manual controls and pauses autoplay', () => {
        const component = fixture.componentInstance;
        [0, 1, 2].forEach((i) => component.markIntroLoaded(i));
        fixture.detectChanges();
        fixture.nativeElement
            .querySelector('[aria-label="Следующая фотография"]')
            .click();
        fixture.detectChanges();
        expect(component.activeIntroSlide()).toBe(1);
        expect(component.introPaused()).toBeTrue();
        expect(
            fixture.nativeElement
                .querySelector('.league-intro__photo--active')
                .getAttribute('src'),
        ).toBe('brand/photos/match-duel.jpg');
        component.stepIntro(-1);
        component.stepIntro(-1);
        expect(component.activeIntroSlide()).toBe(2);
    });
    it('advances automatically after 6.5 seconds and stops on pause', fakeAsync(() => {
        const component = fixture.componentInstance;
        [0, 1, 2].forEach((i) => component.markIntroLoaded(i));
        fixture.detectChanges();
        tick(6499);
        expect(component.activeIntroSlide()).toBe(0);
        tick(1);
        fixture.detectChanges();
        expect(component.activeIntroSlide()).toBe(1);
        component.introPaused.set(true);
        fixture.detectChanges();
        tick(13000);
        expect(component.activeIntroSlide()).toBe(1);
        fixture.destroy();
    }));
    it('respects reduced motion and keyboard focus', fakeAsync(() => {
        const component = fixture.componentInstance;
        [0, 1, 2].forEach((i) => component.markIntroLoaded(i));
        component.introReducedMotion.set(true);
        fixture.detectChanges();
        tick(7000);
        expect(component.activeIntroSlide()).toBe(0);
        expect(
            fixture.nativeElement.querySelector(
                '[aria-label="Приостановить автосмену фотографий"]',
            ),
        ).toBeNull();
        component.introReducedMotion.set(false);
        component.introFocused.set(true);
        fixture.detectChanges();
        tick(7000);
        expect(component.activeIntroSlide()).toBe(0);
        component.introFocused.set(false);
        fixture.detectChanges();
        tick(6500);
        expect(component.activeIntroSlide()).toBe(1);
        fixture.destroy();
    }));
    it('does not switch to an unloaded or failed image', () => {
        const component = fixture.componentInstance;
        component.markIntroLoaded(0);
        component.stepIntro(1);
        expect(component.activeIntroSlide()).toBe(0);
        component.markIntroLoaded(2);
        component.stepIntro(1);
        expect(component.activeIntroSlide()).toBe(2);
        component.markIntroFailed(2);
        expect(component.activeIntroSlide()).toBe(0);
    });
});
