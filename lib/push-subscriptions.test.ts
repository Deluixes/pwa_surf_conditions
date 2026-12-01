import { describe, it, expect } from 'vitest';
import {
  subscriptionKey,
  validateSubscription,
  parseStoredRecord,
  isExpiredPushStatus,
} from './push-subscriptions';
import { DEFAULT_NOTIFICATION_PREFS } from './preferences';

const keys = { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA', auth: 'tBHItJI5svbpez7KI4CCXg' };

describe('subscriptionKey', () => {
  it('donne deux clés différentes pour deux endpoints du même service push', () => {
    const a = subscriptionKey('https://fcm.googleapis.com/fcm/send/AAAA111:xyz');
    const b = subscriptionKey('https://fcm.googleapis.com/fcm/send/BBBB222:abc');
    expect(a).not.toBe(b);
  });

  it('est stable pour un même endpoint', () => {
    const e = 'https://web.push.apple.com/QaBcD';
    expect(subscriptionKey(e)).toBe(subscriptionKey(e));
  });

  it('garde le préfixe push:', () => {
    expect(subscriptionKey('https://web.push.apple.com/x')).toMatch(/^push:[0-9a-f]{64}$/);
  });
});

describe('validateSubscription', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://web.push.apple.com/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
  ])('accepte un service push connu : %s', (endpoint) => {
    expect(validateSubscription({ endpoint, keys })).toEqual({ endpoint, keys });
  });

  it('refuse une URL en http', () => {
    expect(validateSubscription({ endpoint: 'http://fcm.googleapis.com/x', keys })).toBeNull();
  });

  it('refuse un hôte inconnu', () => {
    expect(validateSubscription({ endpoint: 'https://evil.example.com/x', keys })).toBeNull();
  });

  it("refuse un hôte qui imite un service push par suffixe", () => {
    expect(validateSubscription({ endpoint: 'https://evilgoogleapis.com/x', keys })).toBeNull();
  });

  it('refuse un abonnement sans clés', () => {
    expect(validateSubscription({ endpoint: 'https://fcm.googleapis.com/x' })).toBeNull();
  });

  it('refuse une entrée qui n\'est pas un objet', () => {
    expect(validateSubscription('nimporte quoi')).toBeNull();
    expect(validateSubscription(null)).toBeNull();
  });

  it('refuse un endpoint démesuré', () => {
    const endpoint = 'https://fcm.googleapis.com/' + 'a'.repeat(2000);
    expect(validateSubscription({ endpoint, keys })).toBeNull();
  });

  it('ne garde que endpoint et keys', () => {
    const r = validateSubscription({
      endpoint: 'https://fcm.googleapis.com/x',
      expirationTime: null,
      keys: { ...keys, extra: 'x' },
      autre: 'champ',
    });
    expect(r).toEqual({ endpoint: 'https://fcm.googleapis.com/x', keys });
  });
});

describe('parseStoredRecord', () => {
  const subscription = { endpoint: 'https://fcm.googleapis.com/x', keys };

  it('lit le nouveau format { subscription, prefs }', () => {
    const prefs = { ...DEFAULT_NOTIFICATION_PREFS, minScore: 8 };
    expect(parseStoredRecord({ subscription, prefs })).toEqual({ subscription, prefs, legacy: false });
  });

  it("lit l'ancien format (abonnement brut) avec les préférences par défaut", () => {
    expect(parseStoredRecord(subscription)).toEqual({
      subscription,
      prefs: DEFAULT_NOTIFICATION_PREFS,
      legacy: true,
    });
  });

  it('renvoie null pour un enregistrement absent ou illisible', () => {
    expect(parseStoredRecord(null)).toBeNull();
    expect(parseStoredRecord({ foo: 1 })).toBeNull();
  });
});

describe('isExpiredPushStatus', () => {
  it('considère 404 et 410 comme un abonnement mort', () => {
    expect(isExpiredPushStatus(404)).toBe(true);
    expect(isExpiredPushStatus(410)).toBe(true);
  });

  it('ne considère pas une erreur passagère comme un abonnement mort', () => {
    expect(isExpiredPushStatus(429)).toBe(false);
    expect(isExpiredPushStatus(500)).toBe(false);
    expect(isExpiredPushStatus(undefined)).toBe(false);
  });
});
