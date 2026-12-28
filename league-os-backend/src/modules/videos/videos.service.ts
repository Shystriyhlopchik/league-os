import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, In, IsNull, MoreThanOrEqual } from 'typeorm';
import { mkdir, writeFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  CommunitiesService,
  CommunityActor,
} from '../communities/communities.service';
import { CommunityEntity } from '../communities/entities/community.entity';
import { TournamentEntity } from '../tournaments/entities/tournaments.entity';
import { MatchEntity } from '../matches/entities/match.entity';
import { VideoEntity } from './entities/video.entity';
import { SaveEventMarksDto, SaveVideoDto, VideosQuery } from './video.dto';
import { VideoEventMarkEntity } from './entities/video-event-mark.entity';
import { MatchEventEntity } from '../match-events/entities/match-event.entity';
import { normalizeVkVideo } from './vk-video';
import { matchByTitle } from './video-match';

@Injectable()
export class VideosService {
  constructor(
    private readonly db: DataSource,
    private readonly communities: CommunitiesService,
  ) {}

  async publicVideos(query: VideosQuery) {
    // The site community is independent of the currently selected/active tournament.
    const community = await this.db.getRepository(CommunityEntity).findOneBy({
      ...(query.communityId ? { id: query.communityId } : { isDefault: true }),
      isActive: true,
    });
    if (!community) return [];
    const rows = await this.db.getRepository(VideoEntity).find({
      where: {
        communityId: community.id,
        status: 'published',
        showOnHome: true,
      },
      order: { sortOrder: 'ASC', publishedAt: 'DESC', id: 'DESC' },
      take: 8,
    });
    return rows.map(
      ({
        id,
        title,
        coverUrl,
        embedUrl,
        publishedAt,
        tournamentId,
        matchId,
      }) => ({
        id,
        title,
        coverUrl,
        embedUrl,
        publishedAt,
        tournamentId,
        matchId,
      }),
    );
  }

  forMatch(matchId: number) {
    return this.db.getRepository(VideoEntity).find({
      relations: { marks: true },
      select: {
        marks: { eventId: true, second: true },
        id: true,
        title: true,
        category: true,
        coverUrl: true,
        embedUrl: true,
        durationSec: true,
        matchId: true,
        tournamentId: true,
        publishedAt: true,
      },
      where: { matchId, status: 'published', community: { isActive: true } },
      order: { sortOrder: 'ASC', publishedAt: 'DESC', id: 'DESC' },
    });
  }

  async channel(query: VideosQuery) {
    const community = await this.db.getRepository(CommunityEntity).findOneBy({
      ...(query.communityId ? { id: query.communityId } : { isDefault: true }),
      isActive: true,
    });
    const items = community
      ? await this.db.getRepository(VideoEntity).find({
          select: {
            id: true,
            title: true,
            coverUrl: true,
            embedUrl: true,
            category: true,
            publishedAt: true,
            matchId: true,
            tournamentId: true,
            durationSec: true,
            tvOrder: true,
            startsAt: true,
            isLive: true,
          },
          where: { communityId: community.id, status: 'published' },
          order: { publishedAt: 'DESC', id: 'DESC' },
        })
      : [];
    return { serverTime: Date.now(), items };
  }

  async list(communityId: number, query: VideosQuery, actor: CommunityActor) {
    await this.communities.assertAccess(communityId, actor);
    const repo = this.db.getRepository(VideoEntity);
    const [items, total] = await repo.findAndCount({
      where: { communityId },
      relations: { marks: true },
      order: { sortOrder: 'ASC', id: 'DESC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    const homeCount = await repo.countBy({
      communityId,
      status: 'published',
      showOnHome: true,
    });
    return { items, total, homeCount, page: query.page, limit: query.limit };
  }

  async options(
    communityId: number,
    tournamentId: number | undefined,
    actor: CommunityActor,
  ) {
    await this.communities.assertAccess(communityId, actor);
    const tournaments = await this.db.getRepository(TournamentEntity).find({
      where: { season: { competition: { communityId } } },
      order: { id: 'DESC' },
      select: { id: true, name: true },
    });
    if (tournamentId && !tournaments.some((t) => t.id === tournamentId))
      throw new NotFoundException('Турнир не найден в сообществе');
    const matches = tournamentId
      ? await this.db.getRepository(MatchEntity).find({
          where: { tournamentId },
          relations: { homeTeam: true, awayTeam: true },
          order: { matchDatetime: 'ASC', id: 'ASC' },
        })
      : [];
    return {
      tournaments,
      matches: matches.map((m) => ({
        id: m.id,
        label: `${m.homeTeam?.name ?? 'Участник не определён'} — ${m.awayTeam?.name ?? 'Участник не определён'}${m.matchDatetime ? ` · ${new Date(m.matchDatetime).toLocaleDateString('ru-RU', { timeZone: 'Europe/Moscow' })}` : ''} (#${m.id})`,
      })),
    };
  }

  async save(
    communityId: number,
    id: number | null,
    dto: SaveVideoDto,
    actor: CommunityActor,
  ) {
    await this.communities.assertAccess(communityId, actor);
    const embedUrl = normalizeVkVideo(dto.source);
    const coverUrl = dto.coverUrl || null;
    if (coverUrl) {
      // Do not allow a forged URL pointing outside the managed uploads directory.
      if (!/^\/uploads\/videos\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(coverUrl))
        throw new BadRequestException('Недопустимая обложка');
      try {
        await access(join(process.cwd(), coverUrl.slice(1)));
      } catch {
        throw new BadRequestException(
          'Обложка не найдена. Загрузите изображение заново.',
        );
      }
    }
    if (dto.status === 'published' && !coverUrl)
      throw new BadRequestException('Перед публикацией загрузите обложку');
    return this.db.transaction(async (manager) => {
      // Serialize the eight-slot limit even when two administrators publish at once.
      await manager.getRepository(CommunityEntity).findOneOrFail({
        where: { id: communityId },
        lock: { mode: 'pessimistic_write' },
      });
      await this.communities.assertAccess(communityId, actor, false, manager);
      const repo = manager.getRepository(VideoEntity);
      const video = id
        ? await repo.findOneBy({ id, communityId })
        : repo.create({ communityId });
      if (!video) throw new NotFoundException('Видео не найдено');
      const durationSec =
        dto.durationSec === undefined
          ? (video.durationSec ?? null)
          : dto.durationSec;
      const tvOrder =
        dto.tvOrder === undefined ? (video.tvOrder ?? null) : dto.tvOrder;
      const startsAt =
        dto.startsAt === undefined
          ? (video.startsAt ?? null)
          : dto.startsAt
            ? new Date(dto.startsAt)
            : null;
      const isLive = dto.isLive ?? video.isLive ?? false;
      if ((tvOrder !== null || startsAt) && !durationSec)
        throw new BadRequestException(
          'Укажите длительность передачи в секундах',
        );
      if ((startsAt && tvOrder !== null) || (isLive && !startsAt))
        throw new BadRequestException(
          'Для трансляции выберите показ по времени, отдельно от цикла',
        );
      if (dto.status === 'published' && startsAt && durationSec) {
        const conflict = await repo
          .createQueryBuilder('v')
          .where(
            'v.community_id = :communityId AND v.status = :status AND v.id <> :id',
            {
              communityId,
              status: 'published',
              id: id ?? 0,
            },
          )
          .andWhere(
            "v.starts_at < :end AND v.starts_at + v.duration_sec * interval '1 second' > :start",
            {
              start: startsAt,
              end: new Date(startsAt.getTime() + durationSec * 1000),
            },
          )
          .getCount();
        if (conflict)
          throw new ConflictException('В это время уже назначена передача');
      }
      let tournamentId = dto.tournamentId ?? null;
      let matchId = dto.matchId ?? null;
      if (
        tournamentId &&
        !(await manager.getRepository(TournamentEntity).existsBy({
          id: tournamentId,
          season: { competition: { communityId } },
        }))
      )
        throw new BadRequestException('Турнир не принадлежит этому сообществу');
      if (
        matchId &&
        (!tournamentId ||
          !(await manager
            .getRepository(MatchEntity)
            .existsBy({ id: matchId, tournamentId })))
      )
        throw new BadRequestException('Выберите матч указанного турнира');
      if (
        !matchId &&
        (dto.autoMatch ?? id === null) &&
        /[-–—−‑]/.test(dto.title)
      ) {
        const fixtures = await manager.getRepository(MatchEntity).find({
          where: {
            tournament: { season: { competition: { communityId } } },
            ...(tournamentId ? { tournamentId } : {}),
          },
          relations: { homeTeam: true, awayTeam: true },
          select: {
            id: true,
            tournamentId: true,
            round: true,
            roundNumber: true,
            homeTeam: { name: true },
            awayTeam: { name: true },
          },
        });
        const game = matchByTitle(dto.title, fixtures);
        if (game) {
          matchId = game.id;
          tournamentId = game.tournamentId;
        }
      }
      if (id && video.matchId) {
        const marks = manager.getRepository(VideoEventMarkEntity);
        const replacing =
          video.matchId !== matchId || video.embedUrl !== embedUrl || isLive;
        if (replacing && (await marks.existsBy({ videoId: id })))
          throw new ConflictException(
            'Перед заменой записи, сменой матча или переходом в прямой эфир удалите отметки событий.',
          );
        if (
          durationSec &&
          durationSec !== video.durationSec &&
          (await marks.existsBy({
            videoId: id,
            second: MoreThanOrEqual(durationSec),
          }))
        )
          throw new ConflictException(
            'Есть отметки за пределами новой длительности записи.',
          );
      }
      if (dto.status === 'published' && dto.showOnHome) {
        const count = await repo.countBy({
          communityId,
          status: 'published',
          showOnHome: true,
        });
        const alreadyFeatured =
          video.status === 'published' && video.showOnHome;
        if (count >= 8 && !alreadyFeatured)
          throw new ConflictException(
            'На главной уже 8 видео. Сначала снимите одно с главной или с публикации.',
          );
      }
      const publishedAt =
        dto.status === 'published' ? (video.publishedAt ?? new Date()) : null;
      Object.assign(video, {
        category: dto.category?.trim() ?? video.category ?? 'Запись',
        durationSec,
        tvOrder,
        startsAt,
        isLive,
        title: dto.title.trim(),
        embedUrl,
        coverUrl,
        status: dto.status,
        showOnHome: dto.showOnHome,
        sortOrder: dto.sortOrder,
        publishedAt,
        tournamentId,
        matchId,
      });
      return repo.save(video);
    });
  }

  async saveMarks(
    communityId: number,
    videoId: number,
    dto: SaveEventMarksDto,
    actor: CommunityActor,
  ) {
    await this.communities.assertAccess(communityId, actor);
    return this.db.transaction(async (manager) => {
      // Use the same lock as editing, archiving or relinking a recording.
      await manager.getRepository(CommunityEntity).findOneOrFail({
        where: { id: communityId },
        lock: { mode: 'pessimistic_write' },
      });
      await this.communities.assertAccess(communityId, actor, false, manager);
      const video = await manager.getRepository(VideoEntity).findOneBy({
        id: videoId,
        communityId,
      });
      if (!video) throw new NotFoundException('Видео не найдено');
      if (!video.matchId || video.matchId !== dto.matchId || video.isLive)
        throw new ConflictException(
          'Проверьте привязку записи к матчу и обновите список видео.',
        );
      const ids = dto.marks.map((mark) => mark.eventId);
      const duration = video.durationSec ?? 86400;
      if (
        dto.marks.some(
          (m) =>
            !Number.isInteger(m.second) || m.second < 0 || m.second >= duration,
        )
      )
        throw new BadRequestException('Отметка за пределами записи.');
      if (ids.length) {
        const count = await manager.getRepository(MatchEventEntity).countBy({
          matchId: video.matchId,
          id: In(ids),
          isCancelled: false,
        });
        if (count !== ids.length)
          throw new BadRequestException(
            'Проверьте события. Одно из них повторяется, отменено или относится к другому матчу.',
          );
      }
      const repo = manager.getRepository(VideoEventMarkEntity);
      await repo.delete({ videoId });
      if (ids.length)
        await repo.insert(
          dto.marks.map(({ eventId, second }) => ({
            videoId,
            eventId,
            second,
          })),
        );
      return dto.marks;
    });
  }

  async archive(communityId: number, id: number, actor: CommunityActor) {
    await this.communities.assertAccess(communityId, actor);
    await this.db.transaction(async (manager) => {
      await manager.getRepository(CommunityEntity).findOneOrFail({
        where: { id: communityId },
        lock: { mode: 'pessimistic_write' },
      });
      await this.communities.assertAccess(communityId, actor, false, manager);
      const result = await manager
        .getRepository(VideoEntity)
        .softDelete({ id, communityId, deletedAt: IsNull() });
      if (!result.affected) throw new NotFoundException('Видео не найдено');
    });
  }

  async cover(
    communityId: number,
    actor: CommunityActor,
    file?: { buffer: Buffer; mimetype: string },
  ) {
    await this.communities.assertAccess(communityId, actor);
    const b = file?.buffer;
    let extension: string | undefined;
    if (
      b &&
      file?.mimetype === 'image/png' &&
      b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    )
      extension = 'png';
    if (
      b &&
      file?.mimetype === 'image/jpeg' &&
      b[0] === 255 &&
      b[1] === 216 &&
      b[2] === 255
    )
      extension = 'jpg';
    if (
      b &&
      file?.mimetype === 'image/webp' &&
      b.subarray(0, 4).toString() === 'RIFF' &&
      b.subarray(8, 12).toString() === 'WEBP'
    )
      extension = 'webp';
    if (!b || !extension || b.length > 5 * 1024 * 1024)
      throw new BadRequestException(
        'Загрузите PNG, JPEG или WebP размером до 5 МБ',
      );
    const name = `${randomUUID()}.${extension}`;
    const directory = join(process.cwd(), 'uploads', 'videos');
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, name), b, { flag: 'wx' });
    return { url: `/uploads/videos/${name}` };
  }
}
