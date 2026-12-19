import {
  IsBoolean,
  IsArray,
  Max,
  IsInt,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Min,
} from 'class-validator';

import type { NewsContentBlock } from '../news-blocks';

export class CreateNewsDto {
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99)
  featuredOrder?: number;

  @IsOptional()
  @IsArray()
  blocks?: NewsContentBlock[] | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  communityId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  vkTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12000)
  vkText?: string;

  // Accepted for compatibility with older clients; ignored by publication and metadata.
  @IsOptional()
  @IsString()
  @MaxLength(500)
  vkImageUrl?: string;

  @IsString()
  @Length(3, 180)
  title: string;

  @IsOptional()
  @IsString()
  @Length(3, 200)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  excerpt?: string;

  @IsString()
  @Length(1, 50000)
  content: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  coverUrl?: string;
}
