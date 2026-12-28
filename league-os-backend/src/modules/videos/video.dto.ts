import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsObject,
  ValidateNested,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  ValidateIf,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

class EventMarkDto {
  @IsInt() @Min(1) eventId: number;
  @IsInt() @Min(0) @Max(86399) second: number;
}

export class SaveEventMarksDto {
  @IsInt() @Min(1) matchId: number;
  @IsArray()
  @ArrayMaxSize(1000)
  @IsObject({ each: true })
  @ArrayUnique((mark: EventMarkDto) => mark?.eventId)
  @ValidateNested({ each: true })
  @Type(() => EventMarkDto)
  marks: EventMarkDto[];
}

export class SaveVideoDto {
  @IsString()
  @MaxLength(180)
  @Matches(/\S/, { message: 'Укажите название видео' })
  title: string;
  @IsString() @MaxLength(5000) source: string;
  @IsOptional()
  @IsString()
  @Matches(/^\/uploads\/videos\/[0-9a-f-]{36}\.(jpg|png|webp)$/)
  coverUrl?: string | null;
  @IsIn(['draft', 'published']) status: 'draft' | 'published';
  @IsBoolean() showOnHome: boolean;
  @IsInt() @Min(0) @Max(9999) sortOrder: number;
  @IsOptional() @IsInt() @Min(1) tournamentId?: number | null;
  @IsOptional() @IsInt() @Min(1) matchId?: number | null;
  @IsOptional() @IsBoolean() autoMatch?: boolean;
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(/\S/)
  @MaxLength(32)
  category?: string;
  @IsOptional() @IsInt() @Min(1) @Max(86400) durationSec?: number | null;
  @IsOptional() @IsInt() @Min(0) @Max(9999) tvOrder?: number | null;
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/T.*(Z|[+-]\d\d:\d\d)$/)
  startsAt?: string | null;
  @IsOptional() @IsBoolean() isLive?: boolean;
}
export class VideosQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) communityId?: number;
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(50) limit = 20;
}
export class VideoOptionsQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) tournamentId?: number;
}
