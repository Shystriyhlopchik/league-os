import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { VideosService } from './videos.service';
import { VideoEntity } from './entities/video.entity';
import { CommunityEntity } from '../communities/entities/community.entity';
import { SaveVideoDto, VideosQuery } from './video.dto';

jest.mock('node:fs/promises', () => ({
  ...jest.requireActual('node:fs/promises'),
  access: jest.fn().mockResolvedValue(undefined),
}));

describe('Community videos', () => {
  const actor = { id: 7, roles: [] };
  let service: VideosService;
  let repo: any;
  let community: any;
  let access: any;
  let manager: any;
  const payload = (overrides = {}): SaveVideoDto => ({
    title: 'Обзор матча',
    source: 'https://vk.com/video-1_2',
    status: 'draft',
    showOnHome: true,
    sortOrder: 0,
    ...overrides,
  });
  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([]),
      findAndCount: jest.fn().mockResolvedValue([[], 0]),
      countBy: jest.fn().mockResolvedValue(0),
      create: jest.fn((v) => ({ ...v })),
      save: jest.fn((v) => Promise.resolve(v)),
      findOneBy: jest.fn().mockResolvedValue(null),
      softDelete: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    community = {
      findOneBy: jest.fn().mockResolvedValue({ id: 2 }),
      findOneOrFail: jest.fn().mockResolvedValue({ id: 2 }),
    };
    access = { assertAccess: jest.fn().mockResolvedValue({ id: 2 }) };
    manager = {
      getRepository: jest.fn((entity) =>
        entity === CommunityEntity ? community : repo,
      ),
    };
    const db: any = {
      ...manager,
      transaction: jest.fn((work) => work(manager)),
    };
    service = new VideosService(db, access);
  });
  describe('recording event marks', () => {
    const save = (second: number) =>
      service.saveMarks(
        2,
        1,
        { matchId: 45, marks: [{ eventId: 11, second }] },
        actor,
      );
    beforeEach(() => {
      repo.findOneBy.mockResolvedValue({ matchId: 45, durationSec: 90 });
      repo.countBy.mockResolvedValue(1);
      repo.delete = jest.fn();
      repo.insert = jest.fn();
    });
    it('saves the actual second, including zero, for one recording', async () => {
      expect(await save(0)).toEqual([{ eventId: 11, second: 0 }]);
      expect(repo.findOneBy).toHaveBeenCalledWith({ id: 1, communityId: 2 });
      expect(repo.countBy).toHaveBeenCalledWith({
        matchId: 45,
        isCancelled: false,
        id: expect.anything(),
      });
      expect(repo.delete).toHaveBeenCalledWith({ videoId: 1 });
      expect(repo.insert).toHaveBeenCalledWith([
        { videoId: 1, eventId: 11, second: 0 },
      ]);
    });
    it('clears only the selected recording', async () => {
      await service.saveMarks(2, 1, { matchId: 45, marks: [] }, actor);
      expect(repo.delete).toHaveBeenCalledWith({ videoId: 1 });
      expect(repo.insert).not.toHaveBeenCalled();
    });
    it.each([-1, 0.1, 90, 91])(
      'rejects invalid second %s before deleting marks',
      async (second) => {
        await expect(save(second)).rejects.toBeInstanceOf(BadRequestException);
        expect(repo.delete).not.toHaveBeenCalled();
      },
    );
    it('rejects cancelled or foreign events', async () => {
      repo.countBy.mockResolvedValue(0);
      await expect(save(5)).rejects.toBeInstanceOf(BadRequestException);
      expect(repo.delete).not.toHaveBeenCalled();
    });
    it.each([{ matchId: 46 }, { matchId: 45, isLive: true }])(
      'requires a recording of the requested match %j',
      async (video) => {
        repo.findOneBy.mockResolvedValue(video);
        await expect(save(5)).rejects.toBeInstanceOf(ConflictException);
        expect(repo.delete).not.toHaveBeenCalled();
      },
    );
    it('checks community permissions before writing', async () => {
      access.assertAccess.mockRejectedValue(new ForbiddenException());
      await expect(save(5)).rejects.toBeInstanceOf(ForbiddenException);
      expect(repo.delete).not.toHaveBeenCalled();
    });
  });
  it('public home defaults to the active default community and caps at eight', async () => {
    await service.publicVideos(new VideosQuery());
    expect(community.findOneBy).toHaveBeenCalledWith({
      isDefault: true,
      isActive: true,
    });
    expect(repo.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { communityId: 2, status: 'published', showOnHome: true },
        take: 8,
      }),
    );
  });
  it('scopes the channel to all published videos in an active community', async () => {
    const result = await service.channel({
      ...new VideosQuery(),
      communityId: 2,
    });
    expect(community.findOneBy).toHaveBeenCalledWith({ id: 2, isActive: true });
    expect(repo.find.mock.calls[0][0].where).toEqual({
      communityId: 2,
      status: 'published',
    });
    expect(result.serverTime).toEqual(expect.any(Number));
  });
  it.each([
    { tvOrder: 0 },
    { isLive: true, durationSec: 30 },
    { tvOrder: 1, durationSec: 30, startsAt: '2026-12-24T11:00:00Z' },
  ])('rejects invalid scheduling %j', async (fields) => {
    await expect(
      service.save(2, null, payload(fields), actor),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('rejects overlapping scheduled broadcasts', async () => {
    repo.createQueryBuilder = jest.fn().mockReturnValue({
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getCount: jest.fn().mockResolvedValue(1),
    });
    await expect(
      service.save(
        2,
        null,
        payload({
          status: 'published',
          coverUrl: '/uploads/videos/12345678-1234-1234-1234-123456789abc.jpg',
          isLive: true,
          durationSec: 60,
          startsAt: '2026-12-24T11:00:00Z',
        }),
        actor,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('keeps schedule data when editing with a legacy payload', async () => {
    repo.findOneBy.mockResolvedValue({
      id: 1,
      communityId: 2,
      tvOrder: 0,
      durationSec: 42,
    });
    const saved = await service.save(2, 1, payload(), actor);
    expect(saved).toMatchObject({ tvOrder: 0, durationSec: 42 });
  });
  it('does not disclose unpublished fields in public results', async () => {
    repo.find.mockResolvedValue([
      {
        id: 1,
        title: 'Видео',
        status: 'published',
        communityId: 2,
        deletedAt: null,
      },
    ]);
    const result = await service.publicVideos(new VideosQuery());
    expect(result[0]).not.toHaveProperty('status');
    expect(result[0]).not.toHaveProperty('deletedAt');
  });
  it('returns no videos when the default community is absent', async () => {
    community.findOneBy.mockResolvedValue(null);
    expect(await service.publicVideos(new VideosQuery())).toEqual([]);
    expect(repo.find).not.toHaveBeenCalled();
  });
  it.each(['list', 'save', 'archive', 'cover', 'options'])(
    'denies %s without community management access',
    async (action) => {
      access.assertAccess.mockRejectedValue(new ForbiddenException());
      const calls = {
        list: () => service.list(2, new VideosQuery(), actor),
        save: () => service.save(2, null, payload(), actor),
        archive: () => service.archive(2, 1, actor),
        cover: () => service.cover(2, actor),
        options: () => service.options(2, undefined, actor),
      };
      await expect(calls[action]()).rejects.toBeInstanceOf(ForbiddenException);
      expect(repo.save).not.toHaveBeenCalled();
      expect(repo.softDelete).not.toHaveBeenCalled();
    },
  );
  it('normalizes sources and allows saving a draft without a cover', async () => {
    const saved = await service.save(2, null, payload(), actor);
    expect(saved.embedUrl).toBe(
      'https://vkvideo.ru/video_ext.php?oid=-1&id=2&autoplay=0',
    );
    expect(saved.communityId).toBe(2);
    expect(saved.publishedAt).toBeNull();
    expect(community.findOneOrFail).toHaveBeenCalledWith(
      expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
    );
  });
  it('requires a cover before publication', async () => {
    await expect(
      service.save(2, null, payload({ status: 'published' }), actor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('rejects a ninth published home video', async () => {
    repo.countBy.mockResolvedValue(8);
    await expect(
      service.save(
        2,
        null,
        payload({
          status: 'published',
          coverUrl: '/uploads/videos/12345678-1234-1234-1234-123456789abc.jpg',
        }),
        actor,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('allows editing a featured video when all eight slots are occupied', async () => {
    repo.countBy.mockResolvedValue(8);
    repo.findOneBy.mockResolvedValue({
      id: 1,
      communityId: 2,
      status: 'published',
      showOnHome: true,
    });
    await expect(
      service.save(
        2,
        1,
        payload({
          status: 'published',
          coverUrl: '/uploads/videos/12345678-1234-1234-1234-123456789abc.jpg',
        }),
        actor,
      ),
    ).resolves.toHaveProperty('status', 'published');
  });
  it('allows nonfeatured publications even when all eight slots are occupied', async () => {
    repo.countBy.mockResolvedValue(8);
    await expect(
      service.save(
        2,
        null,
        payload({
          status: 'published',
          showOnHome: false,
          coverUrl: '/uploads/videos/12345678-1234-1234-1234-123456789abc.jpg',
        }),
        actor,
      ),
    ).resolves.toHaveProperty('showOnHome', false);
  });
  it('never accepts remote or traversal cover URLs', async () => {
    await expect(
      service.save(
        2,
        null,
        payload({ coverUrl: '/uploads/videos/../../secret.png' }),
        actor,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('scopes updates and deletion by community ID', async () => {
    await expect(service.save(2, 99, payload(), actor)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(repo.findOneBy).toHaveBeenCalledWith({ id: 99, communityId: 2 });
    await service.archive(2, 99, actor);
    expect(repo.softDelete).toHaveBeenCalledWith(
      expect.objectContaining({ id: 99, communityId: 2 }),
    );
  });
  it('validates linked tournaments and matches', async () => {
    repo.existsBy = jest.fn().mockResolvedValue(false);
    await expect(
      service.save(2, null, payload({ tournamentId: 77 }), actor),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.save(2, null, payload({ matchId: 88 }), actor),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });
  const game = {
    id: 45,
    tournamentId: 7,
    round: 'Тур 4',
    homeTeam: { name: 'ЧАЗ-Альгешево' },
    awayTeam: { name: 'ЧЭТК' },
  };
  const title = '4 тур, ЧЭТК — ЧАЗ-Альгешево';
  it('links one matching pair and round in the community on creation', async () => {
    repo.find.mockResolvedValue([game, { ...game, id: 46, round: '1 тур' }]);
    const saved = await service.save(2, null, payload({ title }), actor);
    expect(saved).toMatchObject({ tournamentId: 7, matchId: 45 });
    expect(repo.find.mock.calls[0][0].where).toEqual({
      tournament: { season: { competition: { communityId: 2 } } },
    });
  });
  it('limits automatic lookup to the selected tournament', async () => {
    repo.existsBy = jest.fn().mockResolvedValue(true);
    repo.find.mockResolvedValue([game]);
    const saved = await service.save(
      2,
      null,
      payload({
        title: 'ЧАЗ-Альгешево - ЧЭТК · Обзор',
        tournamentId: 7,
      }),
      actor,
    );
    expect(saved.matchId).toBe(45);
    expect(repo.find.mock.calls[0][0].where.tournamentId).toBe(7);
  });
  it('does not guess between repeat meetings or match a substring', async () => {
    repo.find.mockResolvedValue([game, { ...game, id: 46 }]);
    expect(
      (await service.save(2, null, payload({ title }), actor)).matchId,
    ).toBeNull();
    repo.find.mockResolvedValue([game]);
    for (const other of [
      'ЧАЗ-Альгешево — ЧЭТК-2',
      'Тур 3. ЧЭТК — ЧАЗ-Альгешево',
    ]) {
      expect(
        (await service.save(2, null, payload({ title: other }), actor)).matchId,
      ).toBeNull();
    }
  });
  it('respects manual linking and opting out', async () => {
    repo.existsBy = jest.fn().mockResolvedValue(true);
    repo.find.mockResolvedValue([game]);
    const manual = payload({ title, tournamentId: 7, matchId: 77 });
    expect((await service.save(2, null, manual, actor)).matchId).toBe(77);
    const unlinked = payload({ title, autoMatch: false });
    expect((await service.save(2, null, unlinked, actor)).matchId).toBeNull();
    expect(repo.find).not.toHaveBeenCalled();
  });
  it('only serves published recordings for this match in an active community', async () => {
    await service.forMatch(45);
    expect(repo.find.mock.calls[0][0].where).toEqual({
      matchId: 45,
      status: 'published',
      community: { isActive: true },
    });
  });
  it('rejects masquerading SVG uploads', async () => {
    await expect(
      service.cover(2, actor, {
        buffer: Buffer.from('<svg onload="alert(1)"></svg>'),
        mimetype: 'image/png',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
