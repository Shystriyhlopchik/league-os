import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { NewsApiService } from '../../entities/news/api/news.api.service';
import { NewsEditorPageComponent } from './news-editor-page.component';

describe('Legacy news conversion', () => {
    it('loads plain content as one editable block and retains the placement on save', () => {
        const article = {
            id: 33,
            communityId: 7,
            slug: 'itogi',
            title: 'Итоги',
            content: 'Первый абзац.\n\nВторой абзац.',
            isFeatured: true,
            featuredOrder: 6,
            status: 'draft',
        };
        const api = {
            getAdminById: () => of(article),
            vkConnection: () => of({ configured: false }),
            vkStatus: () => of(null),
            update: jasmine.createSpy('update').and.returnValue(of(article)),
        };
        TestBed.configureTestingModule({
            imports: [NewsEditorPageComponent],
            providers: [
                provideRouter([]),
                { provide: NewsApiService, useValue: api },
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            paramMap: convertToParamMap({ newsId: '33' }),
                        },
                    },
                },
            ],
        });
        const fixture = TestBed.createComponent(NewsEditorPageComponent);
        fixture.detectChanges();
        const page = fixture.componentInstance;
        expect(page.form.controls.blocks.value).toEqual([
            { type: 'text', text: article.content },
        ]);
        expect(page.form.pristine).toBeTrue();
        page.save(false);
        expect(api.update).toHaveBeenCalledWith(
            33,
            jasmine.objectContaining({
                content: article.content,
                isFeatured: true,
                featuredOrder: 6,
            }),
        );
        fixture.destroy();
    });
});
