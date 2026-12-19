import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { NewsCardVm } from '../../../entities/news/model/news-card.vm';
import { HomeNews } from '../../../entities/news/model/news.types';
import { mapNewsToCardVm } from '../../../entities/news/model/news.mapper';
import { NewsApiService } from '../../../entities/news/api/news.api.service';

@Injectable()
export class NewsPreviewStore {
    private readonly api = inject(NewsApiService);
    private readonly destroyRef = inject(DestroyRef);
    readonly selection = signal<HomeNews>({ featured: [], feed: [] });
    readonly news = signal<NewsCardVm[]>([]);
    readonly isLoading = signal(false);
    readonly error = signal(false);
    readonly hasMore = signal(true);
    private nextPage = 1;

    loadHome() {
        if (this.isLoading()) return;
        this.isLoading.set(true);
        this.error.set(false);
        this.api
            .getHomeSelection()
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.isLoading.set(false)),
            )
            .subscribe({
                next: (selection) => this.selection.set(selection),
                error: () => this.error.set(true),
            });
    }

    loadMore(limit: number) {
        if (this.isLoading() || !this.hasMore()) return;
        this.isLoading.set(true);
        this.error.set(false);
        this.api
            .getPage(this.nextPage, limit)
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.isLoading.set(false)),
            )
            .subscribe({
                next: (page) => {
                    const seen = new Set(this.news().map((item) => item.id));
                    this.news.update((items) => [
                        ...items,
                        ...page
                            .filter((item) => !seen.has(item.id))
                            .map(mapNewsToCardVm),
                    ]);
                    this.hasMore.set(page.length === limit);
                    this.nextPage++;
                },
                error: () => this.error.set(true),
            });
    }
}
