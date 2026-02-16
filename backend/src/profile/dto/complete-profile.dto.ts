import { IsString, Length, Matches } from 'class-validator';

export class CompleteProfileDto {
  @IsString()
  @Length(3, 24)
  @Matches(/^[a-zA-Z0-9_]+$/, {
    message: 'Username can only include letters, numbers, and underscores',
  })
  username!: string;
}
