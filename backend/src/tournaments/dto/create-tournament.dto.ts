import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsDateString, IsInt, IsNotEmpty, IsString, MaxLength, Min } from 'class-validator';

export class CreateTournamentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  gameName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  tournamentName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  seasonName!: string;

  @IsString()
  @IsNotEmpty()
  imageUrl!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  entryFeeKobo!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  prizePoolText!: string;

  @IsDateString()
  startsAt!: string;

  @IsString()
  @IsNotEmpty()
  status!: 'UPCOMING' | 'LIVE' | 'ENDED';

  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  rules!: string[];
}
