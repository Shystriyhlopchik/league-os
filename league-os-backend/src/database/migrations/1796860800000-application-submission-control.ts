import { MigrationInterface, QueryRunner } from 'typeorm';

export class ApplicationSubmissionControl1796860800000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    // NULL preserves existing automatic deadlines until an administrator explicitly intervenes.
    await q.query(
      `ALTER TABLE tournaments ADD COLUMN application_submission_control jsonb`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE tournaments DROP COLUMN application_submission_control`,
    );
  }
}
