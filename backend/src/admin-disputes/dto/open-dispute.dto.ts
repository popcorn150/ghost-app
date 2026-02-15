import { IsOptional, IsString, MinLength } from 'class-validator';

export class OpenDisputeDto {
  @IsOptional()
  @IsString()
  openedByProfileId?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  reason?: string;
}
