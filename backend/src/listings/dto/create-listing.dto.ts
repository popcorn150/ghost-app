import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class CredentialInput {
  @IsString()
  label: string;

  @IsString()
  value: string;
}

export class CreateListingDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  game: string;

  @IsString()
  description: string;

  @IsInt()
  @Min(1)
  price: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CredentialInput)
  credentials: CredentialInput[];
}
