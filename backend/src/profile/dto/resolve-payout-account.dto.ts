import { IsString, Length, Matches, MaxLength } from 'class-validator';

export class ResolvePayoutAccountDto {
  @IsString()
  @MaxLength(24)
  bankCode!: string;

  @IsString()
  @Length(10, 10)
  @Matches(/^\d+$/, { message: 'accountNumber must contain digits only' })
  accountNumber!: string;
}
