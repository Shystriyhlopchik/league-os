import { Component, inject, input, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { NewsContentBlock, vkEmbedUrl, imageUrl, httpsUrl } from './blocks';

@Component({
    selector: 'app-news-content-view',
    templateUrl: './news-content-view.component.html',
    styleUrl: './news-content-view.component.scss',
})
export class NewsContentViewComponent {
    readonly blocks = input.required<readonly NewsContentBlock[]>();
    protected readonly imageUrl = imageUrl;
    protected readonly httpsUrl = httpsUrl;
    private readonly sanitizer = inject(DomSanitizer);
    protected readonly videos = signal(new Map<string, SafeResourceUrl>());

    protected loadVideo(raw: string) {
        const src = vkEmbedUrl(raw);
        // Only the fixed VK host and numeric IDs produced by vkEmbedUrl are trusted.
        if (src)
            this.videos.update((current) =>
                new Map(current).set(
                    raw,
                    this.sanitizer.bypassSecurityTrustResourceUrl(src),
                ),
            );
    }
}
