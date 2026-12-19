import {
    Component,
    DestroyRef,
    inject,
    input,
    model,
    output,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, finalize } from 'rxjs';
import { NewsContentBlock, blockError, imageUrl } from './blocks';

@Component({
    selector: 'app-rich-text-editor',
    templateUrl: './rich-text-editor.component.html',
    styleUrl: './rich-text-editor.component.scss',
})
export class RichTextEditorComponent {
    readonly blocks = model.required<readonly NewsContentBlock[]>();
    readonly uploadImage =
        input.required<(file: File) => Observable<{ url: string }>>();
    readonly busyChange = output<boolean>();
    readonly showValidationErrors = input(false);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly blockError = blockError;
    protected readonly imageUrl = imageUrl;
    protected readonly uploadError = signal('');
    protected readonly uploadingKey = signal('');
    protected readonly blockMenuAt = signal<number | null>(null);
    protected readonly collapsedBlocks = signal<ReadonlySet<number>>(new Set());
    protected readonly draggedIndex = signal<number | null>(null);

    protected insertBlock(
        type: NewsContentBlock['type'],
        index = this.blocks().length,
    ): void {
        this.collapsedBlocks.set(new Set());
        const block = this.createBlock(type);
        this.blocks.update((items) => [
            ...items.slice(0, index),
            block,
            ...items.slice(index),
        ]);
        this.blockMenuAt.set(null);
    }

    protected toggleBlockMenu(index: number): void {
        this.blockMenuAt.update((current) =>
            current === index ? null : index,
        );
    }

    protected blockLabel(type: NewsContentBlock['type']): string {
        return {
            text: 'Текст',
            heading: 'Подзаголовок',
            image: 'Изображение',
            gallery: 'Галерея',
            video: 'Видео ВКонтакте',
            list: 'Список',
            quote: 'Цитата',
            link: 'Ссылка',
        }[type];
    }

    private createBlock(type: NewsContentBlock['type']): NewsContentBlock {
        return type === 'gallery'
            ? { type, images: [{ url: '', alt: '', caption: '' }] }
            : type === 'image'
              ? { type, url: '', alt: '', caption: '' }
              : type === 'video'
                ? { type, url: '', caption: '' }
                : type === 'list'
                  ? { type, items: [''] }
                  : type === 'quote'
                    ? { type, text: '', author: '' }
                    : type === 'link'
                      ? { type, url: '', label: '', description: '' }
                      : { type, text: '' };
    }

    protected updateBlock(index: number, field: string, value: string): void {
        this.blocks.update((items) =>
            items.map((block, blockIndex) =>
                blockIndex === index
                    ? ({ ...block, [field]: value } as NewsContentBlock)
                    : block,
            ),
        );
    }

    protected updateList(index: number, value: string): void {
        this.blocks.update((items) =>
            items.map((block, blockIndex) =>
                blockIndex === index && block.type === 'list'
                    ? { ...block, items: value.split('\n') }
                    : block,
            ),
        );
    }

    protected updateGalleryImage(
        blockIndex: number,
        imageIndex: number,
        field: 'url' | 'alt' | 'caption',
        value: string,
    ): void {
        this.blocks.update((items) =>
            items.map((block, index) =>
                index === blockIndex && block.type === 'gallery'
                    ? {
                          ...block,
                          images: block.images.map(
                              (image, currentImageIndex) =>
                                  currentImageIndex === imageIndex
                                      ? { ...image, [field]: value }
                                      : image,
                          ),
                      }
                    : block,
            ),
        );
    }

    protected addGalleryImage(blockIndex: number): void {
        this.blocks.update((items) =>
            items.map((block, index) =>
                index === blockIndex && block.type === 'gallery'
                    ? {
                          ...block,
                          images: [
                              ...block.images,
                              { url: '', alt: '', caption: '' },
                          ],
                      }
                    : block,
            ),
        );
    }

    protected removeGalleryImage(blockIndex: number, imageIndex: number): void {
        this.blocks.update((items) =>
            items.map((block, index) =>
                index === blockIndex && block.type === 'gallery'
                    ? {
                          ...block,
                          images: block.images.filter(
                              (_, current) => current !== imageIndex,
                          ),
                      }
                    : block,
            ),
        );
    }

    protected removeBlock(index: number): void {
        this.collapsedBlocks.set(new Set());
        this.blockMenuAt.set(null);
        const block = this.blocks()[index];
        if (
            this.blockHasContent(block) &&
            !window.confirm('Удалить заполненный блок?')
        ) {
            return;
        }
        this.blocks.update((items) =>
            items.filter((_, current) => current !== index),
        );
    }

    protected duplicateBlock(index: number): void {
        this.collapsedBlocks.set(new Set());
        this.blockMenuAt.set(null);
        const copy = structuredClone(this.blocks()[index]);
        this.blocks.update((items) => [
            ...items.slice(0, index + 1),
            copy,
            ...items.slice(index + 1),
        ]);
    }

    protected toggleBlock(index: number): void {
        this.collapsedBlocks.update((current) => {
            const next = new Set(current);
            next.has(index) ? next.delete(index) : next.add(index);
            return next;
        });
    }

    protected moveBlock(index: number, direction: -1 | 1): void {
        this.collapsedBlocks.set(new Set());
        this.blockMenuAt.set(null);
        const target = index + direction;
        if (target < 0 || target >= this.blocks().length) {
            return;
        }
        this.blocks.update((items) => {
            const next = [...items];
            [next[index], next[target]] = [next[target], next[index]];
            return next;
        });
    }

    protected startDragging(index: number): void {
        this.draggedIndex.set(index);
    }

    protected dropBlock(targetIndex: number): void {
        if (this.uploadingKey()) return;
        this.blockMenuAt.set(null);
        const sourceIndex = this.draggedIndex();
        this.draggedIndex.set(null);
        if (sourceIndex === null || sourceIndex === targetIndex) {
            return;
        }
        this.blocks.update((items) => {
            const next = [...items];
            const [moved] = next.splice(sourceIndex, 1);
            next.splice(targetIndex, 0, moved);
            return next;
        });
        this.collapsedBlocks.set(new Set());
    }

    protected uploadBlockImage(event: Event, blockIndex: number): void {
        this.upload(event, `block:${blockIndex}`, (url) =>
            this.updateBlock(blockIndex, 'url', url),
        );
    }

    protected uploadGalleryImage(
        event: Event,
        blockIndex: number,
        imageIndex: number,
    ): void {
        this.upload(event, `gallery:${blockIndex}:${imageIndex}`, (url) =>
            this.updateGalleryImage(blockIndex, imageIndex, 'url', url),
        );
    }

    private upload(event: Event, key: string, applyUrl: (url: string) => void) {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        input.value = '';
        if (!file || this.uploadingKey()) return;
        if (
            !['image/jpeg', 'image/webp', 'image/png'].includes(file.type) ||
            file.size > 5 * 1024 * 1024
        ) {
            this.uploadError.set(
                'Выберите PNG, JPEG или WebP размером до 5 МБ.',
            );
            return;
        }
        this.uploadError.set('');
        this.uploadingKey.set(key);
        this.busyChange.emit(true);
        this.uploadImage()(file)
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => {
                    this.uploadingKey.set('');
                    this.busyChange.emit(false);
                }),
            )
            .subscribe({
                next: ({ url }) => applyUrl(url),
                error: () =>
                    this.uploadError.set(
                        'Не удалось загрузить фото. Проверьте соединение и повторите попытку.',
                    ),
            });
    }
    private blockHasContent(block: NewsContentBlock): boolean {
        switch (block.type) {
            case 'text':
            case 'heading':
            case 'quote':
                return Boolean(block.text.trim());
            case 'image':
            case 'video':
            case 'link':
                return Boolean(block.url.trim());
            case 'gallery':
                return block.images.some((image) => image.url.trim());
            case 'list':
                return block.items.some((item) => item.trim());
        }
    }
}
