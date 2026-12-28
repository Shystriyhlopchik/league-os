import { MigrationInterface, QueryRunner } from 'typeorm';

export class VideoEventMarks1798100000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`CREATE TABLE video_event_marks (
      video_id integer NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
      event_id integer NOT NULL REFERENCES match_events(id) ON DELETE CASCADE,
      video_second integer NOT NULL CHECK (video_second BETWEEN 0 AND 86399),
      PRIMARY KEY (video_id, event_id)
    )`);
    await queryRunner.query(
      'CREATE INDEX "IDX_video_marks_event" ON video_event_marks(event_id)',
    );
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('DROP TABLE video_event_marks');
  }
}
