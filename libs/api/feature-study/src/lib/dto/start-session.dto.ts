import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional } from 'class-validator';

export class StartSessionDto {
  @ApiProperty()
  @IsInt()
  languageId!: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  goalId?: number;
}
