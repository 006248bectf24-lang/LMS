import crypto from 'crypto';

/**
 * Generates a cryptographically random, unguessable certificate ID
 * (e.g., CERT-7F9A21C04B8E5D3A19F2). Never sequential.
 */
export function generateCertificateId(): string {
  const randomHex = crypto.randomBytes(10).toString('hex').toUpperCase();
  return `CERT-${randomHex}`;
}

export function generateResetToken(): { rawToken: string; hashedToken: string } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = hashToken(rawToken);
  return { rawToken, hashedToken };
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Fisher-Yates shuffle returning a new array without mutating input.
 */
export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
