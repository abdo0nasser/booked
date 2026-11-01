import { argon2id, hash, verify } from 'argon2';

// OWASP-recommended argon2id minimum: 19 MiB memory, 2 iterations, 1 lane.
const OPTIONS = {
  type: argon2id,
  memoryCost: 19_456, // KiB
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

/** True only if the password matches. A malformed stored hash returns false. */
export async function verifyPassword(
  storedHash: string,
  password: string,
): Promise<boolean> {
  try {
    return await verify(storedHash, password);
  } catch {
    return false;
  }
}
