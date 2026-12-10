import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CommunityEntity } from '../communities/entities/community.entity';
import { CommunityTeamEntity } from '../registrations/entities/registration.entity';

@Injectable()
export class TeamMapService {
  constructor(private readonly db: DataSource) {}

  async publicMap(communityId?: number) {
    const community = await this.db.manager.findOneBy(
      CommunityEntity,
      communityId
        ? { id: communityId, isActive: true }
        : { isDefault: true, isActive: true },
    );
    if (!community) throw new NotFoundException('Сообщество не найдено');
    const links = await this.db.manager.find(CommunityTeamEntity, {
      where: {
        communityId: community.id,
        isActive: true,
        team: { isActive: true, profileStatus: 'published' },
      },
      relations: { team: true },
    });
    return {
      community: { id: community.id, name: community.name },
      teams: links
        .map(({ team }) => ({
          id: team.id,
          name: team.name,
          slug: team.slug,
          logoUrl: team.logoUrl || null,
          city: team.city || team.village || null,
          foundedYear: team.foundedYear || null,
          location: team.mapLocation || null,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    };
  }
}
