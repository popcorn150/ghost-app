import { IsEmail, IsString, Length } from 'class-validator';

export class ContactFormDto {
  @IsString()
  @Length(2, 120)
  fullName!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @Length(5, 5000)
  message!: string;
}

