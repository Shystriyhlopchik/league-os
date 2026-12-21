import { MigrationInterface, QueryRunner } from 'typeorm';

export class SiteAppearance1797897600000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
      CREATE TABLE site_appearance (
        id smallint PRIMARY KEY CHECK (id = 1),
        new_year boolean NOT NULL DEFAULT false
      )
    `);
    await queryRunner.query('INSERT INTO site_appearance (id) VALUES (1)');
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query('DROP TABLE site_appearance');
  }
}
