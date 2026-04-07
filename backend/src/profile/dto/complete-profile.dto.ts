import { IsString, Length, Matches } from 'class-validator';

export class CompleteProfileDto {
  @IsString()
  @Length(3, 24)
  @Matches(/^[^\s/]+$/, {
    message: 'Username can include special characters, but cannot contain spaces or "/"',
  })
  username!: string;
}
