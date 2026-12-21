import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { NewsPreviewComponent } from './news-preview.component';
import { NewsApiService } from '../../../../entities/news/api/news.api.service';

describe('Editorial news layout', () => {
    const items = Array.from({ length: 15 }, (_, i) => ({
        id: i + 1,
        slug: `article-${i + 1}`,
        title: `Новость ${i + 1}`,
        coverUrl: null,
        publishedAt: '2026-10-25',
        excerpt: 'Краткое описание',
        content: 'Текст новости',
    }));
    const api = jasmine.createSpyObj<NewsApiService>('NewsApiService', [
        'getHomeSelection',
        'getPage',
    ]);
    beforeEach(() => {
        api.getHomeSelection.calls.reset();
        api.getPage.calls.reset();
        TestBed.configureTestingModule({
            imports: [NewsPreviewComponent],
            providers: [
                provideRouter([]),
                { provide: NewsApiService, useValue: api },
            ],
        });
    });
    function setup(
        featured = items.slice(0, 5),
        feed = items.slice(5),
        archive = false,
    ) {
        api.getHomeSelection.and.returnValue(of({ featured, feed }));
        const fixture = TestBed.createComponent(NewsPreviewComponent);
        if (archive) fixture.componentRef.setInput('variant', 'page');
        fixture.detectChanges();
        return { fixture, root: fixture.nativeElement as HTMLElement };
    }
    it('renders the editor selection before the compact chronological feed', () => {
        const { root } = setup();
        expect(
            root.querySelector('.editorial')?.firstElementChild?.className,
        ).toBe('highlights');
        expect(root.querySelectorAll('.lead').length).toBe(1);
        expect(root.querySelector('.lead p')?.textContent).toContain(
            'Краткое описание',
        );
        expect(root.querySelectorAll('.story:not(.lead)').length).toBe(4);
        expect(root.querySelectorAll('aside .entry').length).toBe(10);
        expect(root.querySelector('aside img')).toBeNull();
        expect(
            Array.from(root.querySelectorAll('.entry,.story')).map((a) =>
                a.getAttribute('href'),
            ),
        ).toEqual(items.map((item) => '/news/' + item.slug));
        expect(
            root.querySelector('.editorial-heading a')?.getAttribute('href'),
        ).toBe('/news');
        expect(root.querySelector('aside .more')).toBeNull();
    });
    it('does not promote a regular article when no lead is marked', () => {
        const { root } = setup([], items.slice(0, 2));
        expect(root.querySelector('.story')).toBeNull();
        expect(root.querySelectorAll('.entry').length).toBe(2);
    });
    it('uses the brand fallback when a cover is missing', () => {
        const { root } = setup(items.slice(0, 1), []);
        expect(root.querySelector('.lead .fallback')).not.toBeNull();
        expect(root.querySelector('aside')).toBeNull();
        expect(root.querySelector('.editorial-heading a')).not.toBeNull();
    });
    it('pages all ten headlines without moving the lead or fetching the archive', () => {
        const { root, fixture } = setup(items.slice(0, 1), items.slice(1, 11));
        const [prev, next] =
            root.querySelectorAll<HTMLButtonElement>('.pagination button');
        const titles = () =>
            Array.from(
                root.querySelectorAll('.entry span'),
                (node) => node.textContent,
            );
        const first = titles();
        expect(first.length).toBe(4);
        expect(prev.disabled).toBeTrue();
        next.click();
        fixture.detectChanges();
        const second = titles();
        next.click();
        fixture.detectChanges();
        expect(next.disabled).toBeTrue();
        expect([...first, ...second, ...titles()]).toEqual(
            items.slice(1, 11).map((item) => item.title),
        );
        prev.click();
        fixture.detectChanges();
        expect(titles()).toEqual(second);
        expect(root.querySelector('.lead')?.getAttribute('href')).toBe(
            '/news/article-1',
        );
        expect(api.getPage).not.toHaveBeenCalled();
    });

    it('bounds the excerpt and keeps a ten-item feed beside the lead only on wide screens', () => {
        const title =
            'В расписании 4-го тура Дворовой лиги произошли небольшие изменения.';
        const excerpt =
            'В предстоящие выходные игроки отправятся на Кубок России по мини-футболу!\n\n'.repeat(
                20,
            );
        const { root } = setup(
            [{ ...items[0], title, excerpt }],
            items.slice(1, 11).map((item) => ({ ...item, title })),
        );
        const lead = root.querySelector<HTMLElement>('.lead')!;
        const text = root.querySelector<HTMLElement>('.lead p')!;
        const feed = root.querySelector<HTMLElement>('aside')!;
        for (const width of [1296, 940, 382, 297]) {
            root.style.width = width + 'px';
            expect(text.scrollHeight).toBeGreaterThan(text.clientHeight);
            expect(text.clientHeight).toBeLessThanOrEqual(
                Math.ceil(3 * parseFloat(getComputedStyle(text).lineHeight)),
            );
            expect(root.scrollWidth).toBeLessThanOrEqual(width);
            const main = lead.getBoundingClientRect();
            const side = feed.getBoundingClientRect();
            if (width > 900) {
                expect(side.top).toBeCloseTo(main.top, 0);
                expect(side.height - main.height).toBeLessThan(100);
            } else {
                expect(side.top).toBeGreaterThan(main.bottom);
            }
        }
    });
    it('balances a short feed against the cover and stacks it on mobile', () => {
        const { root } = setup(items.slice(0, 1), items.slice(1, 3));
        const cover = root.querySelector<HTMLElement>('.lead .cover')!;
        const feed = root.querySelector<HTMLElement>('aside')!;
        expect(root.querySelector('.pagination')).toBeNull();
        root.style.width = '1220px';
        expect(cover.getBoundingClientRect().right).toBeLessThan(
            feed.getBoundingClientRect().left,
        );
        expect(cover.getBoundingClientRect().bottom).toBeCloseTo(
            feed.getBoundingClientRect().bottom,
            0,
        );
        root.style.width = '375px';
        expect(cover.getBoundingClientRect().bottom).toBeLessThan(
            feed.getBoundingClientRect().top,
        );
    });

    it('handles the empty state', () => {
        expect(setup([], []).root.textContent).toContain('Новостей пока нет');
    });
    it('loads the complete archive, preserving the page on failure', () => {
        api.getPage.and.returnValues(
            of(items.slice(0, 6)),
            throwError(() => new Error('offline')),
            of(items.slice(6, 8)),
        );
        const { fixture, root } = setup([], [], true);
        expect(api.getHomeSelection).not.toHaveBeenCalled();
        expect(root.querySelector('.editorial-heading')).toBeNull();
        expect(root.querySelectorAll('app-news-card').length).toBe(6);
        for (let i = 0; i < 2; i++) {
            root.querySelector<HTMLButtonElement>('.more')!.click();
            fixture.detectChanges();
        }
        expect(api.getPage.calls.allArgs()).toEqual([
            [1, 6],
            [2, 6],
            [2, 6],
        ]);
        expect(root.querySelectorAll('app-news-card').length).toBe(8);
        expect(root.querySelector('.more')).toBeNull();
    });
});
