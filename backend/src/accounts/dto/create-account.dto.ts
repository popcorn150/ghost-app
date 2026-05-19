import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

class CredentialEntryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  label!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  value!: string;
}

export class CreateAccountDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  description!: string;

  @IsInt()
  @Min(1)
  price!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  genre!: string;

  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  screenshots!: string[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CredentialEntryDto)
  credentials!: CredentialEntryDto[];
}
