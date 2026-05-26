import { IsBoolean, IsOptional, IsString, ValidateIf } from 'class-validator';

export class InitializeTournamentCheckoutDto {
  @IsString()
  track!: 'FREELANCE_GAMER' | 'GAMER_GUILD';

  @IsOptional()
  @IsBoolean()
  useGhostUsername?: boolean;

  @ValidateIf((o) => o.track === 'FREELANCE_GAMER' && o.useGhostUsername === false)
  @IsString()
  playerName?: string;

  @IsOptional()
  @IsBoolean()
  useDefaultGuildName?: boolean;

  @ValidateIf((o) => o.track === 'GAMER_GUILD' && o.useDefaultGuildName === false)
  @IsString()
  guildName?: string;

  @ValidateIf((o) => o.track === 'GAMER_GUILD')
  @IsString()
  representativeName?: string;
}
