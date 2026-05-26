import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsDateString, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class UpdateTournamentDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  gameName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  tournamentName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  seasonName?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  entryFeeKobo?: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  prizePoolText?: string;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsString()
  status?: 'UPCOMING' | 'LIVE' | 'ENDED';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  rules?: string[];
}
