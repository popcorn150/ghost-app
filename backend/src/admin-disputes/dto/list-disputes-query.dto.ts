import { IsEnum, IsOptional } from 'class-validator';
import { DisputeStatus } from '@prisma/client';

export class ListDisputesQueryDto {
  @IsOptional()
  @IsEnum(DisputeStatus)
  status?: DisputeStatus;
}
