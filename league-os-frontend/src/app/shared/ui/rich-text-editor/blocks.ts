export type NewsContentBlock =
    | { type: 'text'; text: string }
    | { type: 'heading'; text: string }
    | { type: 'image'; url: string; alt: string; caption?: string }
    | { type: 'gallery'; images: readonly NewsBlockImage[] }
    | { type: 'video'; url: string; caption?: string }
    | { type: 'list'; items: readonly string[] }
    | { type: 'quote'; text: string; author?: string }
    | { type: 'link'; url: string; label: string; description?: string };

export interface NewsBlockImage {
    url: string;
    alt: string;
    caption?: string;
}

export function httpsUrl(value: string) {
    try {
        const url = new URL(value);
        return (
            value.length <= 2000 &&
            url.protocol === 'https:' &&
            !url.username &&
            !url.password
        );
    } catch {
        return false;
    }
}

export function imageUrl(value: string) {
    return (
        /^\/uploads\/news\/[a-f0-9-]{36}\.(jpg|webp|png)$/.test(value) ||
        httpsUrl(value)
    );
}

export function vkEmbedUrl(raw: string) {
    if (!httpsUrl(raw)) return null;
    const url = new URL(raw);
    if (!['vk.com', 'vkvideo.ru'].includes(url.hostname.replace(/^www\./, '')))
        return null;
    const match = url.pathname.match(/^\/video(-?\d+)_(\d+)\/?$/);
    if (!match && url.pathname !== '/video_ext.php') return null;
    const oid = match?.[1] ?? url.searchParams.get('oid') ?? '';
    const id = match?.[2] ?? url.searchParams.get('id') ?? '';
    return /^-?\d+$/.test(oid) && /^\d+$/.test(id)
        ? `https://vk.com/video_ext.php?oid=${oid}&id=${id}&hd=2`
        : null;
}

function validImage(image: NewsBlockImage) {
    return (
        imageUrl(image.url) &&
        image.alt.trim() &&
        image.alt.length <= 500 &&
        (image.caption?.length ?? 0) <= 1000
    );
}

export function blockError(block: NewsContentBlock): string {
    switch (block.type) {
        case 'text':
        case 'heading':
        case 'quote':
            if (block.type === 'quote' && (block.author?.length ?? 0) > 1000)
                return 'Сократите имя автора до 1000 символов.';
            return block.text.trim() ? '' : 'Заполните текст блока.';
        case 'image':
            return validImage(block)
                ? ''
                : 'Добавьте файл или HTTPS-адрес, описание до 500 и подпись до 1000 символов.';
        case 'gallery':
            return block.images.length &&
                block.images.length <= 30 &&
                block.images.every(validImage)
                ? ''
                : 'Добавьте от 1 до 30 фотографий с описаниями. Проверьте адреса и подписи.';
        case 'video':
            return vkEmbedUrl(block.url) && (block.caption?.length ?? 0) <= 1000
                ? ''
                : 'Проверьте ссылку ВК и длину подписи (до 1000 символов).';
        case 'list':
            return block.items.some((i) => i.trim()) &&
                block.items.length <= 200
                ? ''
                : 'Добавьте от 1 до 200 пунктов списка.';
        case 'link':
            return httpsUrl(block.url) &&
                block.label.trim() &&
                block.label.length <= 500 &&
                (block.description?.length ?? 0) <= 1000
                ? ''
                : 'Укажите HTTPS-адрес, название до 500 и описание до 1000 символов.';
    }
}

export function plainText(blocks: readonly NewsContentBlock[]): string {
    return blocks
        .map((block) => {
            switch (block.type) {
                case 'text':
                case 'heading':
                    return block.text;
                case 'quote':
                    return [block.text, block.author]
                        .filter(Boolean)
                        .join(' — ');
                case 'image':
                    return block.caption?.trim() || block.alt;
                case 'gallery':
                    return block.images
                        .map((i) => i.caption?.trim() || i.alt)
                        .join('\n');
                case 'video':
                    return [block.caption, block.url].filter(Boolean).join(' ');
                case 'link':
                    return [block.label, block.url, block.description]
                        .filter(Boolean)
                        .join(' ');
                case 'list':
                    return block.items
                        .filter((i) => i.trim())
                        .map((i) => '• ' + i.trim())
                        .join('\n');
            }
        })
        .join('\n\n')
        .trim();
}
