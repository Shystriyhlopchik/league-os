import { TestBed } from '@angular/core/testing';
import { NewsContentViewComponent } from './news-content-view.component';
import { blockError, vkEmbedUrl } from './blocks';

describe('News content blocks', () => {
    it('does not trust arbitrary embed or gallery addresses', () => {
        expect(vkEmbedUrl('https://vkvideo.ru/video-99_123')).toBe(
            'https://vk.com/video_ext.php?oid=-99&id=123&hd=2',
        );
        expect(vkEmbedUrl('https://example.com/video-99_123')).toBeNull();
        expect(
            vkEmbedUrl('https://vk.com/video_ext.php?oid=-99&id=abc'),
        ).toBeNull();
        expect(
            blockError({
                type: 'gallery',
                images: [{ url: 'javascript:alert(1)', alt: 'Кадр' }],
            }),
        ).toBeTruthy();
    });
    it('renders all supported blocks, treats raw markup as text and waits for a click before embedding VK', () => {
        const fixture = TestBed.createComponent(NewsContentViewComponent);
        const root = fixture.nativeElement as HTMLElement;
        fixture.componentRef.setInput('blocks', [
            { type: 'heading', text: 'Итоги тура' },
            { type: 'text', text: '<strong>Текст</strong>' },
            {
                type: 'image',
                url: '/uploads/news/36184aba-55ff-489c-979b-aeb27c07a9dd.png',
                alt: 'Матч',
            },
            {
                type: 'gallery',
                images: [
                    {
                        url: '/uploads/news/36184aba-55ff-489c-979b-aeb27c07a9dd.png',
                        alt: 'Галерея',
                    },
                ],
            },
            { type: 'list', items: ['Первый', 'Второй'] },
            { type: 'quote', text: 'Отличная игра', author: 'Тренер' },
            { type: 'link', url: 'https://example.com/', label: 'Результаты' },
            { type: 'video', url: 'https://vk.com/video-43_90' },
        ]);
        fixture.detectChanges();
        expect(root.querySelector('h2')?.textContent).toBe('Итоги тура');
        expect(root.querySelector('strong')).toBeNull();
        expect(root.querySelector('p')?.textContent).toContain('<strong>');
        expect(root.querySelectorAll('img').length).toBe(2);
        expect(root.querySelectorAll('li').length).toBe(2);
        expect(root.querySelector('cite')?.textContent).toBe('Тренер');
        expect(root.querySelector('.article-links a')?.textContent).toContain(
            'Результаты',
        );
        expect(root.querySelector('iframe')).toBeNull();
    });
});
