import { Check, Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('site_appearance')
@Check('id = 1')
export class SiteAppearance {
  @PrimaryColumn({ type: 'smallint' })
  id: number;

  @Column({ name: 'new_year', default: false })
  newYear: boolean;
}
