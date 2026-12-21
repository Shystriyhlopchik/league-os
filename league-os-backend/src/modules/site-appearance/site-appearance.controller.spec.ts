import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SiteAppearanceController } from './site-appearance.controller';
import { SiteAppearance } from './site-appearance.entity';

describe('Site appearance permissions', () => {
  let app: INestApplication;
  let roles: string[];
  const repo = {
    upsert: jest.fn(),
    findOneByOrFail: jest.fn().mockResolvedValue({ id: 1, newYear: false }),
  };
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [SiteAppearanceController],
      providers: [
        RolesGuard,
        { provide: getRepositoryToken(SiteAppearance), useValue: repo },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest().user = { roles };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });
  beforeEach(() => {
    roles = [];
    repo.upsert.mockClear();
  });
  afterAll(async () => {
    await app.close();
  });

  it('only publishes the theme state without caching', async () => {
    await request(app.getHttpServer())
      .get('/site-appearance')
      .expect(200, { newYear: false })
      .expect('Cache-Control', 'no-store');
  });
  it.each(['user', 'referee', 'captain', 'player', 'owner'])(
    'rejects %s',
    async (role) => {
      roles = [role];
      await request(app.getHttpServer())
        .put('/site-appearance')
        .send({ newYear: true })
        .expect(403);
      expect(repo.upsert).not.toHaveBeenCalled();
    },
  );
  it.each(['admin', 'super_admin'])(
    'allows %s to update the singleton',
    async (role) => {
      roles = [role];
      for (const newYear of [true, false]) {
        await request(app.getHttpServer())
          .put('/site-appearance')
          .send({ newYear, id: 2 })
          .expect(200, { newYear });
        expect(repo.upsert).toHaveBeenLastCalledWith({ id: 1, newYear }, [
          'id',
        ]);
      }
    },
  );
  it('rejects strings and missing values', async () => {
    roles = ['admin'];
    for (const payload of [{ newYear: 'false' }, {}]) {
      await request(app.getHttpServer())
        .put('/site-appearance')
        .send(payload)
        .expect(400);
    }
    expect(repo.upsert).not.toHaveBeenCalled();
  });
});
