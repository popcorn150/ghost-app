import { IsArray, IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class CreateAccountDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsInt()
  @Min(1)
  price: number;

  @IsString()
  genre: string;

  @IsArray()
  screenshots: string[];

  @IsArray()
  credentials: {
    label: string;
    value: string;
  }[];
}
