import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { MatchEventEntity } from '../../match-events/entities/match-event.entity';
import { VideoEntity } from './video.entity';

@Entity('video_event_marks')
export class VideoEventMarkEntity {
  @PrimaryColumn({ name: 'video_id' }) videoId: number;
  @PrimaryColumn({ name: 'event_id' }) eventId: number;
  @Column({ name: 'video_second' }) second: number;

  @ManyToOne(() => VideoEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'video_id' })
  video: Relation<VideoEntity>;

  @ManyToOne(() => MatchEventEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id' })
  event: Relation<MatchEventEntity>;
}
