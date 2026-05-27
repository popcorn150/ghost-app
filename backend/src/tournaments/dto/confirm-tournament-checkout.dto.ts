import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ConfirmTournamentCheckoutDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  reference!: string;
}

