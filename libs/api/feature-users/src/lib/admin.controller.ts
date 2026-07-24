import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  HttpCode,
  HttpStatus,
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
  AssignPrimaryRoleDto,
  AssignTeacherStudentDto,
  DecideLevelProposalDto,
  SetUserActiveDto,
  SetUserLockedDto,
  UpsertLevelRequirementDto,
} from './dto/classroom.dto';

@ApiTags('admin')
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly classroomService: ClassroomService) {}

  @Get('users')
  async listUsers() {
    return this.classroomService.listUsers();
  }

  @Patch('users/:id/role')
  async assignPrimaryRole(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) userId: number,
    @Body() dto: AssignPrimaryRoleDto,
  ) {
    return this.classroomService.assignPrimaryRole(actor.id, userId, dto);
  }

  @Patch('users/:id/status')
  async setUserActive(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) userId: number,
    @Body() dto: SetUserActiveDto,
  ) {
    return this.classroomService.setUserActive(actor.id, userId, dto);
  }

  @Patch('users/:id/lock')
  async setUserLocked(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) userId: number,
    @Body() dto: SetUserLockedDto,
  ) {
    return this.classroomService.setUserLocked(actor.id, userId, dto);
  }

  @Delete('users/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteUser(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) userId: number,
  ): Promise<void> {
    await this.classroomService.deleteUser(actor.id, userId);
  }

  @Post('teacher-students')
  async assignTeacherStudent(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: AssignTeacherStudentDto,
  ) {
    return this.classroomService.assignTeacherStudent(actor.id, dto);
  }

  @Post('class-groups/:id/teachers')
  async addTeacherToGroup(
    @Param('id', ParseIntPipe) classGroupId: number,
    @Body() dto: AddGroupMemberDto,
  ) {
    return this.classroomService.addTeacherToGroup(classGroupId, dto);
  }

  @Post('level-requirements')
  async upsertLevelRequirement(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpsertLevelRequirementDto,
  ) {
    return this.classroomService.upsertLevelRequirement(actor.id, dto);
  }

  @Patch('level-proposals/:id')
  async decideLevelProposal(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) proposalId: number,
    @Body() dto: DecideLevelProposalDto,
  ) {
    return this.classroomService.decideLevelProposal(actor.id, proposalId, dto);
  }

  @Get('audit-logs')
  async listAuditLogs() {
    return this.classroomService.listAuditLogs();
  }
}
