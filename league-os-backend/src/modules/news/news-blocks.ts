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

function validUrl(value: unknown, media = false): value is string {
  if (typeof value !== 'string' || value.length > 2000) return false;
  if (media && /^\/uploads\/news\/[a-f0-9-]{36}\.(jpg|webp|png)$/.test(value))
    return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function videoUrl(value: string) {
  const url = new URL(value);
  return (
    ['vk.com', 'vkvideo.ru'].includes(url.hostname.replace(/^www\./, '')) &&
    (/^\/video-?\d+_\d+\/?$/.test(url.pathname) ||
      (url.pathname === '/video_ext.php' &&
        /^-?\d+$/.test(url.searchParams.get('oid') || '') &&
        /^\d+$/.test(url.searchParams.get('id') || '')))
  );
}

function required(s: unknown, max = 50000): s is string {
  return typeof s === 'string' && !!s.trim() && s.length <= max;
}
function optional(s: unknown) {
  return s === undefined || (typeof s === 'string' && s.length <= 1000);
}
function image(item: NewsBlockImage) {
  return (
    !!item &&
    validUrl(item.url, true) &&
    required(item.alt, 500) &&
    optional(item.caption) &&
    Object.keys(item).every((k) => ['url', 'alt', 'caption'].includes(k))
  );
}

export function validBlocks(value: unknown): value is NewsContentBlock[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 100 &&
    JSON.stringify(value).length <= 150000 &&
    value.every((block: NewsContentBlock) => {
      if (!block || typeof block !== 'object') return false;
      const only = (...keys: string[]) =>
        Object.keys(block).every((k) => k === 'type' || keys.includes(k));
      switch (block.type) {
        case 'text':
        case 'heading':
          return only('text') && required(block.text);
        case 'quote':
          return (
            only('text', 'author') &&
            required(block.text) &&
            optional(block.author)
          );
        case 'image': {
          const { type, ...rest } = block;
          return image(rest);
        }
        case 'gallery':
          return (
            only('images') &&
            Array.isArray(block.images) &&
            block.images.length > 0 &&
            block.images.length <= 30 &&
            block.images.every(image)
          );
        case 'video':
          return (
            only('url', 'caption') &&
            validUrl(block.url) &&
            videoUrl(block.url) &&
            optional(block.caption)
          );
        case 'list':
          return (
            only('items') &&
            Array.isArray(block.items) &&
            block.items.length > 0 &&
            block.items.length <= 200 &&
            block.items.every((s) => required(s))
          );
        case 'link':
          return (
            only('url', 'label', 'description') &&
            validUrl(block.url) &&
            required(block.label, 500) &&
            optional(block.description)
          );
        default:
          return false;
      }
    })
  );
}
