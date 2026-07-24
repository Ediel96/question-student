import { PasswordService } from './password.service';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('hashes a password as argon2id', async () => {
    const hash = await service.hash('CorrectHorse1');
    expect(hash).toMatch(/^\$argon2id\$/);
  });

  it('verifies a correct password against its hash', async () => {
    const hash = await service.hash('CorrectHorse1');
    await expect(service.verify(hash, 'CorrectHorse1')).resolves.toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await service.hash('CorrectHorse1');
    await expect(service.verify(hash, 'WrongPassword')).resolves.toBe(false);
  });

  it('never throws on a malformed hash, returns false instead', async () => {
    await expect(service.verify('not-a-real-hash', 'anything')).resolves.toBe(false);
  });

  it('produces a different hash each time (random salt)', async () => {
    const [a, b] = await Promise.all([service.hash('SamePassword1'), service.hash('SamePassword1')]);
    expect(a).not.toBe(b);
  });
});
