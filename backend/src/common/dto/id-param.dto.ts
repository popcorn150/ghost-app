import { IsNotEmpty, IsString, MaxLength, Matches } from 'class-validator';

class BaseIdParamDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message: 'Invalid id format',
  })
  id!: string;
}

export class AccountIdParamDto extends BaseIdParamDto {}
export class OrderIdParamDto extends BaseIdParamDto {}
export class RequestIdParamDto extends BaseIdParamDto {}
export class DisputeIdParamDto extends BaseIdParamDto {}
export class ListingIdParamDto extends BaseIdParamDto {}
