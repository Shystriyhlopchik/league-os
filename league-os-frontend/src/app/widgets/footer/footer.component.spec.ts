import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NewYearTheme } from '../../shared/new-year-theme.service';
import { FooterComponent } from './footer.component';

describe('FooterComponent', () => {
    const enabled = signal(false);
    let fixture: ComponentFixture<FooterComponent>;
    let footer: HTMLElement;

    beforeEach(() => {
        enabled.set(false);
        TestBed.configureTestingModule({
            imports: [FooterComponent],
            providers: [
                provideRouter([]),
                { provide: NewYearTheme, useValue: { enabled } },
            ],
        });
        fixture = TestBed.createComponent(FooterComponent);
        fixture.detectChanges();
        footer = fixture.nativeElement.querySelector('footer');
    });

    it('links to the home page, competition, league and contact destinations', () => {
        const links = Array.from(footer.querySelectorAll('a'), (link) =>
            link.getAttribute('href'),
        );
        expect(links).toEqual([
            '/',
            '/matches',
            '/statistics',
            '/statistics/players',
            '/team',
            '/players',
            '/about/philosophy',
            '/about/history',
            '/regulations',
            '/news',
            'https://vk.ru/liga_dvora_cheb',
            'mailto:fsk_vostok@mail.ru',
        ]);
        expect(footer.textContent).toContain(
            '© Дворовая лига ' + new Date().getFullYear(),
        );
        expect(
            footer
                .querySelector('img[alt="Студия Арман"]')
                ?.getAttribute('src'),
        ).toContain('arman-horizontal-reverse.svg');
    });

    it('switches the year-round courtyard to the winter scene and back', () => {
        const scene = () => getComputedStyle(footer, '::after').backgroundImage;
        expect(scene()).toContain('brand/elements/yard.svg');
        enabled.set(true);
        fixture.detectChanges();
        expect(scene()).toContain('brand/winter/yard.svg');
        enabled.set(false);
        fixture.detectChanges();
        expect(scene()).toContain('brand/elements/yard.svg');
    });

    it('returns to the top without navigating away', () => {
        const scroll = spyOn(window, 'scrollTo');
        footer.querySelector('button')!.click();
        expect(scroll).toHaveBeenCalledWith(0, 0);
    });
});
