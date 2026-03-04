import { IsInt, Min } from 'class-validator';

export class CreateWithdrawalRequestDto {
  @IsInt()
  @Min(1)
  amount!: number;
}
