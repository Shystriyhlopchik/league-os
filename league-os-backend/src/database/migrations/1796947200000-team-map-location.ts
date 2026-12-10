import { MigrationInterface, QueryRunner } from 'typeorm';

export class TeamMapLocation1796947200000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    // No approximate positions are backfilled: old schematic x/y values are not geographic data.
    await q.query('ALTER TABLE teams ADD COLUMN map_location jsonb');
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE teams DROP COLUMN map_location');
  }
}
