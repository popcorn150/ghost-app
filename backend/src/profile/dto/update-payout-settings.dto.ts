import { IsString, Length, Matches, MaxLength } from 'class-validator';

export class UpdatePayoutSettingsDto {
  @IsString()
  @MaxLength(120)
  bankName!: string;

  @IsString()
  @Length(6, 20)
  @Matches(/^\d+$/, { message: 'accountNumber must contain digits only' })
  accountNumber!: string;

  @IsString()
  @MaxLength(160)
  accountName!: string;
}
