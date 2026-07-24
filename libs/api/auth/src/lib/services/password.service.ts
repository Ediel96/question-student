import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

@Injectable()
export class PasswordService {
  private readonly memoryCost = Number(process.env['ARGON2_MEMORY_COST'] ?? 19456);
  private readonly timeCost = Number(process.env['ARGON2_TIME_COST'] ?? 2);
  private readonly parallelism = Number(process.env['ARGON2_PARALLELISM'] ?? 1);

  async hash(plain: string): Promise<string> {
    return argon2.hash(plain, {
      type: argon2.argon2id,
      memoryCost: this.memoryCost,
      timeCost: this.timeCost,
      parallelism: this.parallelism,
    });
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }
}
