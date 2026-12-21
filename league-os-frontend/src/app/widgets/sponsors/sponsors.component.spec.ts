import { TestBed } from '@angular/core/testing';
import { SponsorsComponent } from './sponsors.component';

describe('SponsorsComponent', () => {
    it('keeps the partner links and uses the compact developer logo', () => {
        const fixture = TestBed.createComponent(SponsorsComponent);
        fixture.detectChanges();
        const section: HTMLElement =
            fixture.nativeElement.querySelector('section');
        expect(section.querySelector('h2')?.textContent).toContain(
            'Партнёры лиги',
        );
        expect(
            Array.from(section.querySelectorAll('a'), (link) => link.href),
        ).toEqual(['https://sport-cheb.ru/', 'https://fsk-vostok.rchuv.ru/']);
        expect(
            section
                .querySelector('img[alt="Студия Арман"]')
                ?.getAttribute('src'),
        ).toContain('arman-compact-reverse.svg');
    });
});
