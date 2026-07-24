import { Module } from '@nestjs/common';
import { ReviewsController } from './reviews.controller';
import { ReviewService } from './review.service';
import { StudyController } from './study.controller';
import { StudyService } from './study.service';

@Module({
  controllers: [StudyController, ReviewsController],
  providers: [StudyService, ReviewService],
  exports: [StudyService, ReviewService],
})
export class StudyModule {}
