import { timingSafeEqual } from 'crypto';

// Le cron n'est accessible qu'avec le secret ; sans secret configuré, tout est refusé.
export function isCronAuthorized(authHeader: string | null, secret: string | undefined): boolean {
  if (!secret || !authHeader) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authHeader);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
