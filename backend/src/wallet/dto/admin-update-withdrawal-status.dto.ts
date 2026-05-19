import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export enum AdminWithdrawalStatusUpdate {
  PROCESSING = 'PROCESSING',
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
}

export class AdminUpdateWithdrawalStatusDto {
  @IsEnum(AdminWithdrawalStatusUpdate)
  status!: AdminWithdrawalStatusUpdate;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  failureReason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  receiptImageUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminNote?: string;
}
