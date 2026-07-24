import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  TARGET_CEFR_LEVELS,
  TargetCefrLevel,
} from '@language-learning-platform/shared-constants';

export class CreateWordDto {
  @ApiProperty()
  @IsInt()
  languageId!: number;

  @ApiProperty({ maxLength: 150 })
  @IsString()
  @MaxLength(150)
  word!: string;

  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  lemma?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  senseLabel?: string;

  @ApiProperty({ maxLength: 40 })
  @IsString()
  @MaxLength(40)
  partOfSpeech!: string;

  @ApiPropertyOptional({ maxLength: 180 })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  pronunciation?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  definitionInTargetLanguage?: string;

  @ApiPropertyOptional({ enum: TARGET_CEFR_LEVELS })
  @IsOptional()
  @IsIn(TARGET_CEFR_LEVELS)
  cefrLevel?: TargetCefrLevel;

  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  sourceName?: string;

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  categoryIds?: number[];
}
