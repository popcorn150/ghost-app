import { IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

export enum AdminDisputeResolution {
  BUYER_REFUND = 'BUYER_REFUND',
  SELLER_RELEASE = 'SELLER_RELEASE',
}

export class ResolveDisputeDto {
  @IsEnum(AdminDisputeResolution)
  outcome!: AdminDisputeResolution;

  @IsOptional()
  @IsString()
  @MinLength(3)
  note?: string;
}
