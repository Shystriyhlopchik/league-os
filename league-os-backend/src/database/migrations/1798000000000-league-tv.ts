import { MigrationInterface, QueryRunner } from 'typeorm';

export class LeagueTv1798000000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE videos
    ADD COLUMN category varchar(32) NOT NULL DEFAULT 'Запись',
    ADD COLUMN duration_sec integer CHECK (duration_sec BETWEEN 1 AND 86400),
    ADD COLUMN tv_order integer CHECK (tv_order BETWEEN 0 AND 9999),
    ADD COLUMN starts_at timestamptz,
    ADD COLUMN is_live boolean NOT NULL DEFAULT false,
    ADD CONSTRAINT videos_tv_mode CHECK (
      (tv_order IS NULL OR starts_at IS NULL) AND
      (NOT is_live OR starts_at IS NOT NULL) AND
      (duration_sec IS NOT NULL OR (starts_at IS NULL AND tv_order IS NULL))
    )`);
  }
  async down(q: QueryRunner) {
    await q.query(`ALTER TABLE videos DROP CONSTRAINT videos_tv_mode,
    DROP COLUMN category, DROP COLUMN duration_sec, DROP COLUMN tv_order,
    DROP COLUMN starts_at, DROP COLUMN is_live`);
  }
}
