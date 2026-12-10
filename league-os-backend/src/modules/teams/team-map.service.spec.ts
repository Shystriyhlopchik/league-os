import { ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TeamMapService } from './team-map.service';
import { TeamWorkspaceService } from './team-workspace.service';
import { UpdateTeamMapDto } from './dto/team-map.dto';
import { CommunityRole } from '../communities/entities/community-member.entity';
import { CommunityTeamEntity } from '../registrations/entities/registration.entity';

const location = {
  latitude: 56.13,
  longitude: 47.25,
  district: 'Калининский',
  label: 'Территория команды',
  kind: 'origin' as const,
  photoUrl: null,
};
describe('Team map geography and access', () => {
  it('only projects published teams of the active selected community, keeping missing coordinates unknown', async () => {
    const find = jest
      .fn()
      .mockResolvedValue([
        {
          team: {
            id: 2,
            name: 'Команда',
            slug: 'club',
            logoUrl: null,
            createdByUserId: 999,
            profileVersion: 3,
            mapLocation: null,
          },
        },
      ]);
    const service = new TeamMapService({
      manager: {
        findOneBy: jest.fn().mockResolvedValue({ id: 1, name: 'Лига' }),
        find,
      },
    } as never);
    const result = await service.publicMap();
    expect(find).toHaveBeenCalledWith(
      CommunityTeamEntity,
      expect.objectContaining({
        where: {
          communityId: 1,
          isActive: true,
          team: { isActive: true, profileStatus: 'published' },
        },
      }),
    );
    expect(result.teams[0].location).toBeNull();
    expect(result.teams[0]).not.toHaveProperty('createdByUserId');
    expect(result.teams[0]).not.toHaveProperty('profileVersion');
  });
  it('does not silently fall back to another community', async () => {
    const service = new TeamMapService({
      manager: { findOneBy: jest.fn().mockResolvedValue(null) },
    } as never);
    await expect(service.publicMap(999)).rejects.toThrow(
      'Сообщество не найдено',
    );
  });
  const setup = (role: CommunityRole) => {
    const team = {
      id: 2,
      profileVersion: 3,
      mapLocation: null as typeof location | null,
    };
    const manager = {
      findOneOrFail: jest.fn(async () => team),
      findOneBy: jest.fn(async () => ({ role })),
      save: jest.fn(async (...values) => values.at(-1)),
    };
    const squads = { lockCommunity: jest.fn(), assertManage: jest.fn() };
    const service = new TeamWorkspaceService(
      { transaction: async (callback) => callback(manager) } as never,
      squads as never,
      {} as never,
    );
    jest.spyOn(service, 'canManageAccess').mockResolvedValue(true);
    return { service, team, manager };
  };
  it('allows administrators to confirm and remove a real point and records the change', async () => {
    const { service, team, manager } = setup(CommunityRole.Admin);
    await service.updateMapLocation(
      1,
      2,
      { expectedVersion: 3, location },
      { id: 7, roles: [] },
    );
    expect(team.mapLocation).toEqual(location);
    expect(team.profileVersion).toBe(4);
    expect(manager.save).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'map_location_confirmed',
        actorUserId: 7,
      }),
    );
    await service.updateMapLocation(
      1,
      2,
      { expectedVersion: 4, location: null },
      { id: 7, roles: [] },
    );
    expect(team.mapLocation).toBeNull();
    expect(team.profileVersion).toBe(5);
  });
  it('denies a team owner without community administration rights', async () => {
    const { service, manager } = setup(CommunityRole.Member);
    await expect(
      service.updateMapLocation(
        1,
        2,
        { expectedVersion: 3, location },
        { id: 7, roles: [] },
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('protects against stale editor tabs', async () => {
    const { service, manager } = setup(CommunityRole.Admin);
    await expect(
      service.updateMapLocation(
        1,
        2,
        { expectedVersion: 1, location },
        { id: 7, roles: [] },
      ),
    ).rejects.toThrow('другом окне');
    expect(manager.save).not.toHaveBeenCalled();
  });
  it.each([
    { expectedVersion: 1 },
    { expectedVersion: 1, location: {} },
    { expectedVersion: 1, location: { ...location, latitude: 90 } },
    { expectedVersion: 1, location: { ...location, longitude: 181 } },
    { expectedVersion: 1, location: { ...location, latitude: '56.13' } },
    { expectedVersion: 1, location: { ...location, district: ' ' } },
    { expectedVersion: 1, location: { ...location, kind: 'home-address' } },
    {
      expectedVersion: 1,
      location: { ...location, photoUrl: 'javascript:alert(1)' },
    },
    {
      expectedVersion: 1,
      location: { ...location, photoUrl: 'http://example.test/team.jpg' },
    },
  ])('rejects invalid coordinates and unsafe photo links: %j', async (body) => {
    expect(
      await validate(plainToInstance(UpdateTeamMapDto, body)),
    ).not.toHaveLength(0);
  });
  it.each([location, null])(
    'accepts explicit complete geography or explicit removal: %j',
    async (value) => {
      expect(
        await validate(
          plainToInstance(UpdateTeamMapDto, {
            expectedVersion: 1,
            location: value,
          }),
        ),
      ).toHaveLength(0);
    },
  );
});
