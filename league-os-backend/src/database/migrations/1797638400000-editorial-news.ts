import { MigrationInterface, QueryRunner } from 'typeorm';

export class EditorialNews1797638400000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE news
      ADD COLUMN is_featured boolean NOT NULL DEFAULT false,
      ADD COLUMN featured_order smallint NOT NULL DEFAULT 0 CHECK (featured_order BETWEEN 0 AND 99),
      ADD COLUMN blocks jsonb`);
    // Keep the existing lead at rollout. New publications enter the feed by default.
    await q.query(`UPDATE news SET is_featured = true WHERE id = (
      SELECT id FROM news WHERE status = 'published' AND deleted_at IS NULL
      ORDER BY "publishedAt" DESC NULLS LAST, "createdAt" DESC, id DESC LIMIT 1
    )`);
    await q.query(`CREATE INDEX "IDX_news_featured" ON news (featured_order, "publishedAt" DESC, id DESC)
      WHERE is_featured AND status = 'published' AND deleted_at IS NULL`);
  }

  async down(q: QueryRunner) {
    await q.query(
      'ALTER TABLE news DROP COLUMN blocks, DROP COLUMN featured_order, DROP COLUMN is_featured',
    );
  }
}
