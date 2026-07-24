import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { UserRole } from '@language-learning-platform/shared-models';
import { PrismaService } from '@language-learning-platform/api-database';
import type { AuthenticatedUser } from '@language-learning-platform/api-auth';
import {
  AddGroupMemberDto,
  AssignPrimaryRoleDto,
  AssignTeacherStudentDto,
  AssignmentFeedbackDto,
  CreateClassGroupDto,
  CreateExerciseAssignmentDto,
  CreateLevelProposalDto,
  CreateTeacherQuestionDto,
  DecideLevelProposalDto,
  SetUserActiveDto,
  SetUserLockedDto,
  UpdateTeacherQuestionDto,
  UpsertLevelRequirementDto,
} from './dto/classroom.dto';

const USER_SUMMARY_SELECT = {
  id: true,
  username: true,
  email: true,
  displayName: true,
  role: true,
  isActive: true,
} as const;

@Injectable()
export class ClassroomService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers() {
    return this.prisma.user.findMany({
      select: {
        ...USER_SUMMARY_SELECT,
        createdAt: true,
        lastLoginAt: true,
        lockedUntil: true,
        roleMemberships: {
          select: { role: true, isPrimary: true, assignedAt: true },
          orderBy: { assignedAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async assignPrimaryRole(
    actorId: number,
    userId: number,
    dto: AssignPrimaryRoleDto,
  ) {
    const target = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!target) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'User not found.',
      });
    }

    if (target.role === 'ADMIN' && dto.role !== 'ADMIN') {
      const adminCount = await this.prisma.user.count({
        where: { role: 'ADMIN', isActive: true },
      });
      if (adminCount <= 1) {
        throw new ConflictException({
          code: 'LAST_ADMIN',
          message: 'The last active administrator cannot be demoted.',
        });
      }
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.userRoleMembership.updateMany({
        where: { userId },
        data: { isPrimary: false },
      });
      await tx.userRoleMembership.upsert({
        where: { userId_role: { userId, role: dto.role } },
        create: {
          userId,
          role: dto.role,
          isPrimary: true,
          assignedByUserId: actorId,
        },
        update: {
          isPrimary: true,
          assignedByUserId: actorId,
          assignedAt: new Date(),
        },
      });
      const user = await tx.user.update({
        where: { id: userId },
        data: { role: dto.role },
        select: USER_SUMMARY_SELECT,
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: 'USER_PRIMARY_ROLE_CHANGED',
          entityType: 'User',
          entityId: String(userId),
          changes: { before: target.role, after: dto.role },
        },
      });
      return user;
    });
  }

  async setUserActive(actorId: number, userId: number, dto: SetUserActiveDto) {
    if (actorId === userId && !dto.isActive) {
      throw new BadRequestException({
        code: 'SELF_DEACTIVATION_NOT_ALLOWED',
        message: 'Administrators cannot deactivate their own account.',
      });
    }
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isActive: true },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'User not found.',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          isActive: dto.isActive,
          lockedUntil: dto.isActive ? null : undefined,
        },
        select: USER_SUMMARY_SELECT,
      });
      if (!dto.isActive) {
        await tx.refreshToken.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: dto.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
          entityType: 'User',
          entityId: String(userId),
          changes: { before: existing.isActive, after: dto.isActive },
        },
      });
      return user;
    });
  }

  async setUserLocked(actorId: number, userId: number, dto: SetUserLockedDto) {
    if (actorId === userId && dto.locked) {
      throw new BadRequestException({
        code: 'SELF_LOCK_NOT_ALLOWED',
        message: 'Administrators cannot lock their own account.',
      });
    }
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        lockedUntil: dto.locked ? new Date('9999-12-31T23:59:59.000Z') : null,
        failedLoginAttempts: dto.locked ? undefined : 0,
      },
      select: USER_SUMMARY_SELECT,
    });
    if (dto.locked) {
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await this.prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: dto.locked ? 'USER_LOCKED' : 'USER_UNLOCKED',
        entityType: 'User',
        entityId: String(userId),
      },
    });
    return user;
  }

  async deleteUser(actorId: number, userId: number): Promise<void> {
    if (actorId === userId) {
      throw new BadRequestException({
        code: 'SELF_DELETE_NOT_ALLOWED',
        message: 'Administrators cannot delete their own account.',
      });
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, username: true },
    });
    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'User not found.',
      });
    }
    if (user.role === 'ADMIN') {
      const adminCount = await this.prisma.user.count({
        where: { role: 'ADMIN', isActive: true },
      });
      if (adminCount <= 1) {
        throw new ConflictException({
          code: 'LAST_ADMIN',
          message: 'The last active administrator cannot be deleted.',
        });
      }
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.user.delete({ where: { id: userId } });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: 'USER_DELETED',
          entityType: 'User',
          entityId: String(userId),
          changes: { username: user.username, role: user.role },
        },
      });
    });
  }

  async listAuditLogs() {
    return this.prisma.auditLog.findMany({
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        changes: true,
        ipAddress: true,
        createdAt: true,
        actor: { select: { id: true, username: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async assignTeacherStudent(actorId: number, dto: AssignTeacherStudentDto) {
    if (dto.teacherId === dto.studentId) {
      throw new BadRequestException({
        code: 'INVALID_TEACHER_STUDENT',
        message: 'Teacher and student must be different users.',
      });
    }
    const [teacher, student, existing] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: dto.teacherId },
        select: { role: true, isActive: true },
      }),
      this.prisma.user.findUnique({
        where: { id: dto.studentId },
        select: { role: true, isActive: true },
      }),
      this.prisma.teacherStudent.findFirst({
        where: {
          teacherId: dto.teacherId,
          studentId: dto.studentId,
          languageId: dto.languageId ?? null,
        },
      }),
    ]);
    if (!teacher || teacher.role !== 'TEACHER' || !teacher.isActive) {
      throw new BadRequestException({
        code: 'INVALID_TEACHER',
        message: 'The selected user is not an active teacher.',
      });
    }
    if (!student || student.role !== 'STUDENT' || !student.isActive) {
      throw new BadRequestException({
        code: 'INVALID_STUDENT',
        message: 'The selected user is not an active student.',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const relation = existing
        ? await tx.teacherStudent.update({
            where: { id: existing.id },
            data: { isActive: true, assignedAt: new Date() },
          })
        : await tx.teacherStudent.create({ data: dto });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: 'TEACHER_STUDENT_ASSIGNED',
          entityType: 'TeacherStudent',
          entityId: String(relation.id),
          changes: {
            teacherId: dto.teacherId,
            studentId: dto.studentId,
            languageId: dto.languageId ?? null,
          },
        },
      });
      return relation;
    });
  }

  async listStudents(actor: AuthenticatedUser) {
    return this.prisma.user.findMany({
      where: {
        role: 'STUDENT',
        isActive: true,
        ...(actor.role === 'ADMIN'
          ? {}
          : {
              OR: [
                {
                  assignedTeachers: {
                    some: { teacherId: actor.id, isActive: true },
                  },
                },
                {
                  classGroupStudents: {
                    some: {
                      classGroup: {
                        isActive: true,
                        teachers: { some: { teacherId: actor.id } },
                      },
                    },
                  },
                },
              ],
            }),
      },
      select: {
        ...USER_SUMMARY_SELECT,
        languageProfiles: {
          where: { isActive: true },
          select: {
            languageId: true,
            currentCefrLevel: true,
            targetCefrLevel: true,
            currentStudyStreak: true,
          },
        },
      },
      orderBy: { username: 'asc' },
    });
  }

  async getStudentProgress(actor: AuthenticatedUser, studentId: number) {
    await this.assertStudentAccess(actor, studentId);
    const student = await this.prisma.user.findUnique({
      where: { id: studentId, role: 'STUDENT' },
      select: {
        ...USER_SUMMARY_SELECT,
        languageProfiles: {
          where: { isActive: true },
          include: { language: true },
        },
        wordProgress: {
          select: {
            learningStatus: true,
            totalReviews: true,
            correctReviews: true,
            incorrectReviews: true,
            nextReviewAt: true,
          },
        },
      },
    });
    if (!student) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Student not found.',
      });
    }
    return student;
  }

  async createGroup(actor: AuthenticatedUser, dto: CreateClassGroupDto) {
    return this.prisma.classGroup.create({
      data: {
        ...dto,
        createdByUserId: actor.id,
        ...(actor.role === 'TEACHER'
          ? { teachers: { create: { teacherId: actor.id } } }
          : {}),
      },
      include: {
        language: true,
        teachers: { include: { teacher: { select: USER_SUMMARY_SELECT } } },
      },
    });
  }

  async listGroups(actor: AuthenticatedUser) {
    return this.prisma.classGroup.findMany({
      where:
        actor.role === 'ADMIN'
          ? {}
          : { teachers: { some: { teacherId: actor.id } } },
      include: {
        language: true,
        students: { include: { student: { select: USER_SUMMARY_SELECT } } },
        teachers: { include: { teacher: { select: USER_SUMMARY_SELECT } } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async addStudentToGroup(
    actor: AuthenticatedUser,
    classGroupId: number,
    dto: AddGroupMemberDto,
  ) {
    await this.assertGroupAccess(actor, classGroupId);
    await this.assertUserRole(dto.userId, 'STUDENT');
    return this.prisma.classGroupStudent.upsert({
      where: {
        classGroupId_studentId: {
          classGroupId,
          studentId: dto.userId,
        },
      },
      create: { classGroupId, studentId: dto.userId },
      update: { joinedAt: new Date() },
    });
  }

  async addTeacherToGroup(classGroupId: number, dto: AddGroupMemberDto) {
    await this.assertUserRole(dto.userId, 'TEACHER');
    return this.prisma.classGroupTeacher.upsert({
      where: {
        classGroupId_teacherId: {
          classGroupId,
          teacherId: dto.userId,
        },
      },
      create: { classGroupId, teacherId: dto.userId },
      update: { joinedAt: new Date() },
    });
  }

  async createQuestion(
    actor: AuthenticatedUser,
    dto: CreateTeacherQuestionDto,
  ) {
    return this.prisma.question.create({
      data: {
        ...dto,
        createdByUserId: actor.id,
      },
      select: {
        id: true,
        wordId: true,
        exerciseTypeId: true,
        questionText: true,
        explanation: true,
        difficulty: true,
        isActive: true,
        createdByUserId: true,
        createdAt: true,
      },
    });
  }

  async updateQuestion(
    actor: AuthenticatedUser,
    questionId: number,
    dto: UpdateTeacherQuestionDto,
  ) {
    await this.assertQuestionOwnership(actor, questionId);
    return this.prisma.question.update({
      where: { id: questionId },
      data: dto,
      select: {
        id: true,
        questionText: true,
        explanation: true,
        difficulty: true,
        isActive: true,
        createdByUserId: true,
        updatedAt: true,
      },
    });
  }

  async deleteQuestion(
    actor: AuthenticatedUser,
    questionId: number,
  ): Promise<void> {
    await this.assertQuestionOwnership(actor, questionId);
    await this.prisma.question.delete({ where: { id: questionId } });
  }

  async createAssignment(
    actor: AuthenticatedUser,
    dto: CreateExerciseAssignmentDto,
  ) {
    await this.assertQuestionOwnership(actor, dto.questionId);
    if (
      dto.startsAt &&
      dto.dueAt &&
      new Date(dto.dueAt) <= new Date(dto.startsAt)
    ) {
      throw new BadRequestException({
        code: 'INVALID_ASSIGNMENT_DATES',
        message: 'The due date must be after the start date.',
      });
    }

    const studentIds = new Set(dto.studentIds ?? []);
    if (dto.classGroupId) {
      await this.assertGroupAccess(actor, dto.classGroupId);
      const members = await this.prisma.classGroupStudent.findMany({
        where: { classGroupId: dto.classGroupId },
        select: { studentId: true },
      });
      members.forEach(({ studentId }) => studentIds.add(studentId));
    }
    if (studentIds.size === 0) {
      throw new BadRequestException({
        code: 'ASSIGNMENT_WITHOUT_STUDENTS',
        message: 'Assign at least one student or a group with students.',
      });
    }
    if (actor.role === 'TEACHER') {
      for (const studentId of studentIds) {
        await this.assertStudentAccess(actor, studentId);
      }
    }

    return this.prisma.exerciseAssignment.create({
      data: {
        questionId: dto.questionId,
        assignedByUserId: actor.id,
        classGroupId: dto.classGroupId,
        title: dto.title,
        instructions: dto.instructions,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
        status: dto.status,
        students: {
          create: [...studentIds].map((studentId) => ({ studentId })),
        },
      },
      include: {
        students: {
          include: { student: { select: USER_SUMMARY_SELECT } },
        },
      },
    });
  }

  async listAssignments(actor: AuthenticatedUser) {
    return this.prisma.exerciseAssignment.findMany({
      where:
        actor.role === 'ADMIN'
          ? {}
          : actor.role === 'TEACHER'
            ? { assignedByUserId: actor.id }
            : { students: { some: { studentId: actor.id } } },
      select: {
        id: true,
        title: true,
        instructions: true,
        startsAt: true,
        dueAt: true,
        status: true,
        classGroupId: true,
        question: {
          select: {
            id: true,
            questionText: true,
            difficulty: true,
            exerciseType: {
              select: { exerciseCode: true, exerciseName: true },
            },
          },
        },
        students:
          actor.role === 'STUDENT'
            ? {
                where: { studentId: actor.id },
                select: {
                  assignedAt: true,
                  completedAt: true,
                  score: true,
                  attemptCount: true,
                  feedback: true,
                },
              }
            : {
                select: {
                  studentId: true,
                  assignedAt: true,
                  completedAt: true,
                  score: true,
                  attemptCount: true,
                  feedback: true,
                },
              },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async addAssignmentFeedback(
    actor: AuthenticatedUser,
    assignmentId: number,
    studentId: number,
    dto: AssignmentFeedbackDto,
  ) {
    const assignment = await this.prisma.exerciseAssignment.findUnique({
      where: { id: assignmentId },
      select: { assignedByUserId: true },
    });
    if (!assignment) {
      throw new NotFoundException({
        code: 'ASSIGNMENT_NOT_FOUND',
        message: 'Assignment not found.',
      });
    }
    if (actor.role !== 'ADMIN' && assignment.assignedByUserId !== actor.id) {
      throw new ForbiddenException({
        code: 'ASSIGNMENT_FORBIDDEN',
        message: 'Teachers can only grade their own assignments.',
      });
    }
    return this.prisma.exerciseAssignmentStudent.update({
      where: { assignmentId_studentId: { assignmentId, studentId } },
      data: dto,
    });
  }

  async createLevelProposal(
    actor: AuthenticatedUser,
    dto: CreateLevelProposalDto,
  ) {
    await this.assertStudentAccess(actor, dto.studentId);
    const profile = await this.prisma.userLanguageProfile.findUnique({
      where: {
        userId_languageId: {
          userId: dto.studentId,
          languageId: dto.languageId,
        },
      },
    });
    if (!profile) {
      throw new NotFoundException({
        code: 'LANGUAGE_PROFILE_NOT_FOUND',
        message: 'The student does not have this language profile.',
      });
    }
    const requirement = await this.prisma.cefrLevelRequirement.findUnique({
      where: {
        languageId_fromLevel_toLevel: {
          languageId: dto.languageId,
          fromLevel: profile.currentCefrLevel,
          toLevel: dto.toLevel,
        },
      },
    });
    if (!requirement || !requirement.isActive) {
      throw new BadRequestException({
        code: 'LEVEL_REQUIREMENT_NOT_CONFIGURED',
        message: 'No active requirement exists for this CEFR transition.',
      });
    }
    const [reviewTotals, masteredWords] = await Promise.all([
      this.prisma.userWordProgress.aggregate({
        where: {
          userId: dto.studentId,
          word: { languageId: dto.languageId },
        },
        _sum: { totalReviews: true, correctReviews: true },
      }),
      this.prisma.userWordProgress.count({
        where: {
          userId: dto.studentId,
          learningStatus: 'mastered',
          word: { languageId: dto.languageId },
        },
      }),
    ]);
    const totalReviews = reviewTotals._sum.totalReviews ?? 0;
    const correctReviews = reviewTotals._sum.correctReviews ?? 0;
    const accuracy =
      totalReviews === 0 ? 0 : (correctReviews / totalReviews) * 100;
    if (
      accuracy < Number(requirement.minimumAccuracy) ||
      masteredWords < requirement.minimumMastered ||
      totalReviews < requirement.minimumReviews
    ) {
      throw new BadRequestException({
        code: 'LEVEL_REQUIREMENTS_NOT_MET',
        message: 'The student has not met the configured CEFR requirements.',
        details: {
          current: { accuracy, masteredWords, totalReviews },
          required: {
            accuracy: Number(requirement.minimumAccuracy),
            masteredWords: requirement.minimumMastered,
            totalReviews: requirement.minimumReviews,
          },
        },
      });
    }
    return this.prisma.levelChangeProposal.create({
      data: {
        studentId: dto.studentId,
        languageId: dto.languageId,
        proposedByUserId: actor.id,
        fromLevel: profile.currentCefrLevel,
        toLevel: dto.toLevel,
        rationale: dto.rationale,
      },
    });
  }

  async decideLevelProposal(
    actorId: number,
    proposalId: number,
    dto: DecideLevelProposalDto,
  ) {
    const proposal = await this.prisma.levelChangeProposal.findUnique({
      where: { id: proposalId },
    });
    if (!proposal) {
      throw new NotFoundException({
        code: 'LEVEL_PROPOSAL_NOT_FOUND',
        message: 'Level change proposal not found.',
      });
    }
    if (proposal.status !== 'pending') {
      throw new ConflictException({
        code: 'LEVEL_PROPOSAL_DECIDED',
        message: 'This proposal has already been decided.',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.status === 'approved') {
        await tx.userLanguageProfile.update({
          where: {
            userId_languageId: {
              userId: proposal.studentId,
              languageId: proposal.languageId,
            },
          },
          data: { currentCefrLevel: proposal.toLevel },
        });
      }
      const updated = await tx.levelChangeProposal.update({
        where: { id: proposalId },
        data: {
          status: dto.status,
          decisionNote: dto.decisionNote,
          reviewedByUserId: actorId,
          decidedAt: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: `LEVEL_CHANGE_${dto.status.toUpperCase()}`,
          entityType: 'LevelChangeProposal',
          entityId: String(proposalId),
          changes: {
            studentId: proposal.studentId,
            from: proposal.fromLevel,
            to: proposal.toLevel,
          },
        },
      });
      return updated;
    });
  }

  async upsertLevelRequirement(
    actorId: number,
    dto: UpsertLevelRequirementDto,
  ) {
    const requirement = await this.prisma.cefrLevelRequirement.upsert({
      where: {
        languageId_fromLevel_toLevel: {
          languageId: dto.languageId,
          fromLevel: dto.fromLevel,
          toLevel: dto.toLevel,
        },
      },
      create: { ...dto, configuredByUserId: actorId },
      update: { ...dto, configuredByUserId: actorId, isActive: true },
    });
    await this.prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: 'CEFR_REQUIREMENT_UPSERTED',
        entityType: 'CefrLevelRequirement',
        entityId: String(requirement.id),
        changes: {
          languageId: dto.languageId,
          fromLevel: dto.fromLevel,
          toLevel: dto.toLevel,
          minimumAccuracy: dto.minimumAccuracy,
          minimumMastered: dto.minimumMastered,
          minimumReviews: dto.minimumReviews,
        },
      },
    });
    return requirement;
  }

  private async assertStudentAccess(
    actor: AuthenticatedUser,
    studentId: number,
  ): Promise<void> {
    if (actor.role === 'ADMIN' || actor.id === studentId) return;
    const relation = await this.prisma.user.findFirst({
      where: {
        id: studentId,
        role: 'STUDENT',
        OR: [
          {
            assignedTeachers: {
              some: { teacherId: actor.id, isActive: true },
            },
          },
          {
            classGroupStudents: {
              some: {
                classGroup: {
                  isActive: true,
                  teachers: { some: { teacherId: actor.id } },
                },
              },
            },
          },
        ],
      },
      select: { id: true },
    });
    if (!relation) {
      throw new ForbiddenException({
        code: 'STUDENT_FORBIDDEN',
        message: 'This student is not assigned to the teacher.',
      });
    }
  }

  private async assertGroupAccess(
    actor: AuthenticatedUser,
    classGroupId: number,
  ): Promise<void> {
    const group = await this.prisma.classGroup.findFirst({
      where: {
        id: classGroupId,
        ...(actor.role === 'ADMIN'
          ? {}
          : { teachers: { some: { teacherId: actor.id } } }),
      },
      select: { id: true },
    });
    if (!group) {
      throw new ForbiddenException({
        code: 'CLASS_GROUP_FORBIDDEN',
        message: 'The class group is not assigned to this teacher.',
      });
    }
  }

  private async assertQuestionOwnership(
    actor: AuthenticatedUser,
    questionId: number,
  ): Promise<void> {
    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
      select: { createdByUserId: true },
    });
    if (!question) {
      throw new NotFoundException({
        code: 'QUESTION_NOT_FOUND',
        message: 'Question not found.',
      });
    }
    if (actor.role !== 'ADMIN' && question.createdByUserId !== actor.id) {
      throw new ForbiddenException({
        code: 'QUESTION_FORBIDDEN',
        message: 'Teachers can only modify and assign their own questions.',
      });
    }
  }

  private async assertUserRole(userId: number, role: UserRole): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, isActive: true },
    });
    if (!user || user.role !== role || !user.isActive) {
      throw new BadRequestException({
        code: `INVALID_${role}`,
        message: `The selected user is not an active ${role.toLowerCase()}.`,
      });
    }
  }
}
