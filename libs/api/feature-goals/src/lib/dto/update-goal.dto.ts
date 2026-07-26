import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { CreateGoalDto } from './create-goal.dto';

const GOAL_STATUSES = [
  'planned',
  'active',
  'paused',
  'completed',
  'cancelled',
] as const;
export type GoalStatusValue = (typeof GOAL_STATUSES)[number];

export class UpdateGoalDto extends PartialType(CreateGoalDto) {
  @ApiPropertyOptional({ enum: GOAL_STATUSES })
  @IsOptional()
  @IsIn(GOAL_STATUSES)
  status?: GoalStatusValue;
}
