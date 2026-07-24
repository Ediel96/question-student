import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class RecordReviewDto {
  @ApiProperty()
  @IsInt()
  wordId!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  questionId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  studySessionId?: number;

  @ApiProperty()
  @IsString()
  userAnswer!: string;

  @ApiProperty({ minimum: 0, maximum: 5 })
  @IsInt()
  @Min(0)
  @Max(5)
  recallLevel!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  responseTimeSeconds?: number;
}
