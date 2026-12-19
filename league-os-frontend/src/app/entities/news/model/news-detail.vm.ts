import type { NewsContentBlock } from '../../../shared/ui/rich-text-editor/blocks';
export interface NewsDetailVm {
    blocks?: readonly NewsContentBlock[] | null;
    id: number | string;
    slug: string;

    title: string;
    excerpt?: string | null;
    content: string;

    publishedAt: string | Date;

    imageUrl: string | null;
    imageAlt: string | null;
}
