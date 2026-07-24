import { Module } from '@nestjs/common';
import { AuthModule } from '@language-learning-platform/api-auth';
import { AdminController } from './admin.controller';
import { ClassroomController } from './classroom.controller';
import { ClassroomService } from './classroom.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [AuthModule],
  controllers: [UsersController, AdminController, ClassroomController],
  providers: [UsersService, ClassroomService],
  exports: [UsersService, ClassroomService],
})
export class UsersModule {}
