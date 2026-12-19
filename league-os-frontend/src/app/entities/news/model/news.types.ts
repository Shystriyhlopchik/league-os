import type { NewsContentBlock } from '../../../shared/ui/rich-text-editor/blocks';

export interface NewsPlacement {
    isFeatured?: boolean;
    featuredOrder?: number;
    blocks?: readonly NewsContentBlock[] | null;
}

export type NewsSummary = Pick<
    News,
    | 'id'
    | 'title'
    | 'slug'
    | 'coverUrl'
    | 'excerpt'
    | 'publishedAt'
    | 'createdAt'
>;
export interface HomeNews {
    featured: NewsSummary[];
    feed: NewsSummary[];
}

export interface News extends NewsPlacement {
    communityId?: number;
    slugLocked?: boolean;
    vkTitle?: string | null;
    vkText?: string | null;
    id: number;
    title: string;
    excerpt?: string | null;
    publishedAt: string | null;
    coverUrl: string | null;
    content: string;
    slug: string;
    status?: 'draft' | 'published';
    createdAt?: string;
    updatedAt?: string;
    authorUserId?: number | null;
    updatedByUserId?: number | null;
}

export interface NewsAdminPage {
    items: News[];
    total: number;
    page: number;
    limit: number;
}

export interface SaveNewsRequest extends NewsPlacement {
    communityId?: number;
    vkTitle?: string;
    vkText?: string;
    title: string;
    slug?: string;
    excerpt?: string;
    content: string;
    coverUrl?: string;
}

export interface VkConnection {
    configured: boolean;
    groupId: string | null;
    groupUrl: string | null;
    name?: string;
    message?: string;
    tokenType?: 'community' | 'user';
    publicationVerified?: boolean;
}

export interface NewsPublication {
    id: number;
    status: 'queued' | 'sending' | 'published' | 'failed' | 'unknown';
    message: string;
    imageUrl: string | null;
    articleUrl: string;
    postUrl: string | null;
    errorMessage: string | null;
    publishedAt: string | null;
    attempts: number;
}
