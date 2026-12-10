import { ConflictException, ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TournamentApplicationsService } from './tournament-applications.service';
import { ApplicationSubmissionControlDto } from './registration.dto';
import { DEFAULT_REGISTRATION_POLICY } from './entities/registration.entity';
import { TournamentEntity } from '../tournaments/entities/tournaments.entity';
import { TournamentLifecycleStatus } from '../tournaments/enums/tournament-lifecycle-status.enum';
import { TournamentAccessAction } from '../tournaments/access/tournament-access-action.enum';
import { applicationEditWindow } from './application-edit-window';

describe('Manual tournament application submissions', () => {
  let service: TournamentApplicationsService;
  let tournament: TournamentEntity;
  let manager: { save: jest.Mock; find: jest.Mock };
  let access: { assertAccess: jest.Mock };
  const actor = { id: 8 };
  const command = (
    enabled = true,
    expectedUpdatedAt: string | null = null,
  ) => ({ enabled, expectedUpdatedAt });
  const accepted = { status: 'approved', approvedRevisionId: 12 } as never;
  const window = () => ({ ...applicationEditWindow([]), locked: true });

  beforeEach(() => {
    tournament = Object.assign(new TournamentEntity(), {
      id: 2,
      registrationRequired: true,
      registrationStatus: 'closed',
      lifecycleStatus: TournamentLifecycleStatus.IN_PROGRESS,
      applicationsLockedAt: new Date('2026-12-01T10:00:00Z'),
      registrationPolicy: {
        ...DEFAULT_REGISTRATION_POLICY,
        allowAmendments: false,
        deadline: '2020-01-01T00:00:00Z',
      },
      applicationSubmissionControl: null,
    });
    manager = { save: jest.fn(async (v) => v), find: jest.fn() };
    access = { assertAccess: jest.fn(async () => undefined) };
    service = new TournamentApplicationsService(
      { transaction: async (callback) => callback(manager), manager } as never,
      {} as never,
      access as never,
    );
    jest.spyOn(service, 'lock').mockResolvedValue(tournament);
  });

  it('lets an administrator open and close a started tournament without erasing any legacy settings', async () => {
    const policy = { ...tournament.registrationPolicy };
    const lock = tournament.applicationsLockedAt;
    const enabled = await service.setSubmissionControl(2, command(), actor);
    expect(enabled).toMatchObject({ enabled: true, updatedByUserId: actor.id });
    expect(access.assertAccess).toHaveBeenCalledWith(
      2,
      actor,
      TournamentAccessAction.PUBLISH,
    );
    expect(() =>
      service.assertWritable(tournament, accepted, window()),
    ).not.toThrow();
    expect(await service.editWindow(tournament)).toMatchObject({
      locked: false,
      locksAt: null,
    });
    expect(manager.find).not.toHaveBeenCalled();
    const disabled = await service.setSubmissionControl(
      2,
      command(false, enabled.updatedAt),
      actor,
    );
    expect(Date.parse(disabled.updatedAt)).toBeGreaterThan(
      Date.parse(enabled.updatedAt),
    );
    expect(await service.editWindow(tournament)).toMatchObject({
      locked: true,
      locksAt: null,
    });
    expect(() =>
      service.assertWritable(tournament, accepted, window()),
    ).toThrow('отключена администратором');
    expect(tournament.registrationPolicy).toEqual(policy);
    expect(tournament.applicationsLockedAt).toBe(lock);
    expect(tournament.registrationStatus).toBe('closed');
  });
  it('denies team managers and other callers without publish permission', async () => {
    access.assertAccess.mockRejectedValue(new ForbiddenException());
    await expect(
      service.setSubmissionControl(2, command(), actor),
    ).rejects.toThrow(ForbiddenException);
    expect(manager.save).not.toHaveBeenCalled();
  });
  it.each(['completed', 'legacy', 'not_open'])(
    'does not enable invalid tournament workflow: %s',
    async (mode) => {
      if (mode === 'completed')
        tournament.lifecycleStatus = TournamentLifecycleStatus.COMPLETED;
      if (mode === 'legacy') tournament.registrationRequired = false;
      if (mode === 'not_open') tournament.registrationStatus = 'not_open';
      await expect(
        service.setSubmissionControl(2, command(), actor),
      ).rejects.toThrow(ConflictException);
      expect(manager.save).not.toHaveBeenCalled();
    },
  );
  it('rejects a stale administrator tab without overwriting the last decision', async () => {
    await service.setSubmissionControl(2, command(), actor);
    const previous = tournament.applicationSubmissionControl;
    manager.save.mockClear();
    await expect(
      service.setSubmissionControl(2, command(false), actor),
    ).rejects.toThrow('другим администратором');
    expect(tournament.applicationSubmissionControl).toBe(previous);
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('does not permit new teams in a launched tournament or changes to a submitted revision', async () => {
    await service.setSubmissionControl(2, command(), actor);
    expect(() => service.assertWritable(tournament, null, window())).toThrow(
      'только дозаявки',
    );
    expect(() =>
      service.assertWritable(
        tournament,
        { status: 'submitted', approvedRevisionId: 12 } as never,
        window(),
      ),
    ).toThrow('на рассмотрении');
    tournament.lifecycleStatus = TournamentLifecycleStatus.COMPLETED;
    expect(() =>
      service.assertWritable(tournament, accepted, window()),
    ).toThrow('недоступен');
  });
  it('can explicitly reopen the initial deadline before launch but does not open another tournament', async () => {
    tournament.lifecycleStatus = TournamentLifecycleStatus.DRAFT;
    await service.setSubmissionControl(2, command(), actor);
    expect(() =>
      service.assertWritable(tournament, null, window()),
    ).not.toThrow();
    const other = Object.assign(new TournamentEntity(), tournament, {
      id: 3,
      applicationSubmissionControl: null,
    });
    expect(() => service.assertWritable(other, accepted, window())).toThrow(
      '4-го тура',
    );
  });
  it.each([
    {},
    { enabled: 'true', expectedUpdatedAt: null },
    { enabled: true },
    { enabled: true, expectedUpdatedAt: 'bad-date' },
  ])('validates required booleans and the version token: %j', async (value) => {
    expect(
      await validate(plainToInstance(ApplicationSubmissionControlDto, value)),
    ).not.toHaveLength(0);
  });
  it('accepts a first decision and a subsequent versioned decision', async () => {
    expect(
      await validate(
        plainToInstance(ApplicationSubmissionControlDto, command()),
      ),
    ).toHaveLength(0);
    expect(
      await validate(
        plainToInstance(
          ApplicationSubmissionControlDto,
          command(false, '2026-12-10T10:00:00.001Z'),
        ),
      ),
    ).toHaveLength(0);
  });
});
