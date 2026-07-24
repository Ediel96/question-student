import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  Roles,
  type AuthenticatedUser,
} from '@language-learning-platform/api-auth';
import { ClassroomService } from './classroom.service';
import {
  AddGroupMemberDto,
  AssignmentFeedbackDto,
  CreateClassGroupDto,
  CreateExerciseAssignmentDto,
  CreateLevelProposalDto,
  CreateTeacherQuestionDto,
  UpdateTeacherQuestionDto,
} from './dto/classroom.dto';

@ApiTags('classrooms')
@Controller('classrooms')
export class ClassroomController {
  constructor(private readonly classroomService: ClassroomService) {}

  @Roles('TEACHER', 'ADMIN')
  @Get('students')
  async listStudents(@CurrentUser() actor: AuthenticatedUser) {
    return this.classroomService.listStudents(actor);
  }

  @Roles('TEACHER', 'ADMIN')
  @Get('students/:id/progress')
  async getStudentProgress(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) studentId: number,
  ) {
    return this.classroomService.getStudentProgress(actor, studentId);
  }

  @Roles('TEACHER', 'ADMIN')
  @Post('groups')
  async createGroup(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateClassGroupDto,
  ) {
    return this.classroomService.createGroup(actor, dto);
  }

  @Roles('TEACHER', 'ADMIN')
  @Get('groups')
  async listGroups(@CurrentUser() actor: AuthenticatedUser) {
    return this.classroomService.listGroups(actor);
  }

  @Roles('TEACHER', 'ADMIN')
  @Post('groups/:id/students')
  async addStudentToGroup(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) classGroupId: number,
    @Body() dto: AddGroupMemberDto,
  ) {
    return this.classroomService.addStudentToGroup(actor, classGroupId, dto);
  }

  @Roles('TEACHER', 'ADMIN')
  @Post('questions')
  async createQuestion(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateTeacherQuestionDto,
  ) {
    return this.classroomService.createQuestion(actor, dto);
  }

  @Roles('TEACHER', 'ADMIN')
  @Patch('questions/:id')
  async updateQuestion(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) questionId: number,
    @Body() dto: UpdateTeacherQuestionDto,
  ) {
    return this.classroomService.updateQuestion(actor, questionId, dto);
  }

  @Roles('TEACHER', 'ADMIN')
  @Delete('questions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteQuestion(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) questionId: number,
  ): Promise<void> {
    await this.classroomService.deleteQuestion(actor, questionId);
  }

  @Roles('TEACHER', 'ADMIN')
  @Post('assignments')
  async createAssignment(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateExerciseAssignmentDto,
  ) {
    return this.classroomService.createAssignment(actor, dto);
  }

  @Roles('STUDENT', 'TEACHER', 'ADMIN')
  @Get('assignments')
  async listAssignments(@CurrentUser() actor: AuthenticatedUser) {
    return this.classroomService.listAssignments(actor);
  }

  @Roles('TEACHER', 'ADMIN')
  @Patch('assignments/:assignmentId/students/:studentId/feedback')
  async addAssignmentFeedback(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('studentId', ParseIntPipe) studentId: number,
    @Body() dto: AssignmentFeedbackDto,
  ) {
    return this.classroomService.addAssignmentFeedback(
      actor,
      assignmentId,
      studentId,
      dto,
    );
  }

  @Roles('TEACHER', 'ADMIN')
  @Post('level-proposals')
  async createLevelProposal(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateLevelProposalDto,
  ) {
    return this.classroomService.createLevelProposal(actor, dto);
  }
}
