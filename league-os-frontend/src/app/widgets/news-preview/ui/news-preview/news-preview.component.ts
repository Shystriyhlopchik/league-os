import { Component, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NewsCardComponent } from '../../../../entities/news/ui/news-card/news-card.component';
import { NewsPreviewStore } from '../../model/news-preview.store';

@Component({
    selector: 'app-news-preview',
    imports: [NewsCardComponent, DatePipe, RouterLink],
    providers: [NewsPreviewStore],
    templateUrl: './news-preview.component.html',
    styleUrl: './news-preview.component.scss',
})
export class NewsPreviewComponent implements OnInit {
    readonly store = inject(NewsPreviewStore);
    readonly variant = input<'preview' | 'page'>('preview');
    readonly limit = input(6);
    readonly failedImages = signal(new Set<number>());

    ngOnInit() {
        this.load();
    }

    load() {
        if (this.variant() === 'page') this.store.loadMore(this.limit());
        else this.store.loadHome();
    }

    imageFailed(id: number) {
        this.failedImages.update((ids) => new Set(ids).add(id));
    }
}
