import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '@language-learning-platform/api-auth';
import type { AuthenticatedUser } from '@language-learning-platform/api-auth';
import { RecordReviewDto } from './dto/record-review.dto';
import { ReviewService } from './review.service';

@ApiTags('reviews')
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewService: ReviewService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async record(@CurrentUser() user: AuthenticatedUser, @Body() dto: RecordReviewDto) {
    return this.reviewService.recordAttempt(user.id, dto);
  }
}
