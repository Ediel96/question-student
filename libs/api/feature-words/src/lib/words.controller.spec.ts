import { ROLES_KEY } from '@language-learning-platform/api-auth';
import { WordsController } from './words.controller';

describe('WordsController permissions', () => {
  it.each(['create', 'update', 'remove'] as const)(
    'restricts %s to ADMIN',
    (method) => {
      expect(
        Reflect.getMetadata(ROLES_KEY, WordsController.prototype[method]),
      ).toEqual(['ADMIN']);
    },
  );
});
