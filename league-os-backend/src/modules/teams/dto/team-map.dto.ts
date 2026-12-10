import { Type, Transform } from 'class-transformer';
import {
  IsDefined,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class TeamMapLocationDto {
  @IsNumber() @Min(-85) @Max(85) latitude: number;
  @IsNumber() @Min(-180) @Max(180) longitude: number;
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  district: string;
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  label: string;
  @IsIn(['origin', 'training']) kind: 'origin' | 'training';
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  @Matches(/^(https:\/\/[^\s]+|\/uploads\/[^\s]+)$/)
  photoUrl?: string | null;
}

export class UpdateTeamMapDto {
  @IsInt() @Min(1) expectedVersion: number;
  @ValidateIf((_object, value) => value !== null)
  @IsDefined()
  @ValidateNested()
  @Type(() => TeamMapLocationDto)
  location: TeamMapLocationDto | null;
}
