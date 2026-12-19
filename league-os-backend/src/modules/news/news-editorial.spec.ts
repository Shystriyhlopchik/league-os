import { BadRequestException } from '@nestjs/common';
import { In, Not, Repository } from 'typeorm';
import { NewsService } from './news.service';
import { NewsEntity } from './entities/news.entity';
import { validBlocks } from './news-blocks';

describe('Editorial news', () => {
  it('uses the editor choice even when it is older and excludes visible IDs from the feed', async () => {
    const find = jest
      .fn()
      .mockResolvedValueOnce([{ id: 7 }, { id: 1 }])
      .mockResolvedValueOnce([{ id: 22 }]);
    const service = new NewsService({
      find,
    } as unknown as Repository<NewsEntity>);
    const result = await service.findHomeSelection();
    expect(find).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { status: 'published', isFeatured: true },
        take: 5,
        order: {
          featuredOrder: 'ASC',
          publishedAt: 'DESC',
          createdAt: 'DESC',
          id: 'DESC',
        },
      }),
    );
    expect(find).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { status: 'published', id: Not(In([7, 1])) },
        take: 10,
      }),
    );
    expect(result.feed).toEqual([{ id: 22 }]);
  });

  it('allows only supported blocks and VK video addresses', () => {
    expect(
      validBlocks([
        { type: 'text', text: 'Заголовок' },
        {
          type: 'gallery',
          images: [{ url: 'https://example.com/photo.webp', alt: 'Состав' }],
        },
        { type: 'video', url: 'https://vkvideo.ru/video-99_12' },
      ]),
    ).toBe(true);
    for (const invalid of [
      [],
      [null],
      [{ type: 'text', text: ' ' }],
      [{ type: 'video', url: 'https://example.org/video-99_12' }],
      [{ type: 'gallery', images: [{}] }],
      [{ type: 'link', label: 'Сайт', url: 'javascript:alert(1)' }],
      [{ type: 'html', text: 'test' }],
      [{ type: 'text', text: 'a', extra: 1 }],
    ]) {
      expect(validBlocks(invalid)).toBe(false);
    }
  });

  it('persists and serves the blocks without exposing editorial settings', async () => {
    const findOne = jest.fn().mockResolvedValue(null);
    const repo = {
      findOne,
      create: (row: NewsEntity) => row,
      save: async (row: NewsEntity) => row,
    };
    const service = new NewsService(repo as unknown as Repository<NewsEntity>);
    const payload = {
      title: 'Тур',
      content: 'Текст',
      isFeatured: true,
      featuredOrder: 2,
      blocks: [{ type: 'text' as const, text: 'Текст' }],
    };
    const draft = await service.createDraft(payload, 10, 5);
    expect(draft).toMatchObject({
      ...payload,
      communityId: 5,
      status: 'draft',
    });
    findOne.mockResolvedValueOnce({ ...draft, status: 'published' });
    const article = await service.findBySlug(draft.slug);
    expect(article.blocks).toEqual(payload.blocks);
    expect(article).not.toHaveProperty('isFeatured');
    await expect(
      service.createDraft({ ...payload, blocks: [] }, 10, 5),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
