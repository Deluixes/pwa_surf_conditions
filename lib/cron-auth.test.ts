import { describe, it, expect } from 'vitest';
import { isCronAuthorized } from './cron-auth';

describe('isCronAuthorized', () => {
  it('accepte le bon jeton', () => {
    expect(isCronAuthorized('Bearer s3cret', 's3cret')).toBe(true);
  });

  it('refuse un mauvais jeton', () => {
    expect(isCronAuthorized('Bearer autre', 's3cret')).toBe(false);
  });

  it("refuse une requête sans en-tête", () => {
    expect(isCronAuthorized(null, 's3cret')).toBe(false);
  });

  it("refuse tout quand le secret n'est pas configuré", () => {
    expect(isCronAuthorized(null, undefined)).toBe(false);
    expect(isCronAuthorized('Bearer ', '')).toBe(false);
    expect(isCronAuthorized('Bearer undefined', undefined)).toBe(false);
  });
});
