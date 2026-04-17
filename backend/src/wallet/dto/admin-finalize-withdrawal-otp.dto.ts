import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AdminFinalizeWithdrawalOtpDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(12)
  otp!: string;
}

