import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '@language-learning-platform/api-database';
import { ClassroomService } from './classroom.service';

describe('ClassroomService authorization', () => {
  it('prevents teachers from reading unassigned student progress', async () => {
    const prisma = {
      user: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService;
    const service = new ClassroomService(prisma);

    await expect(
      service.getStudentProgress(
        { id: 10, email: 'teacher@example.com', role: 'TEACHER' },
        20,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('prevents teachers from modifying questions owned by another teacher', async () => {
    const prisma = {
      question: {
        findUnique: jest.fn().mockResolvedValue({ createdByUserId: 11 }),
      },
    } as unknown as PrismaService;
    const service = new ClassroomService(prisma);

    await expect(
      service.updateQuestion(
        { id: 10, email: 'teacher@example.com', role: 'TEACHER' },
        1,
        { questionText: 'Updated question' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
