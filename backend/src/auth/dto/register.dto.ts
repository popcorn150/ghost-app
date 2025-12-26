import { IsEmail, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  refreshToken: string;
  
  @IsEmail()
  email: string;

  @IsString()
  username: string;

  @MinLength(8)
  password: string;
}
