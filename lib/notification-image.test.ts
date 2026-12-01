import { describe, it, expect } from 'vitest';
import {
  buildNotificationImageUrl,
  parseNotificationImageParams,
  notificationImageBaseUrl,
  imageDataFor,
  notificationImageUrlFor,
  type NotificationImageData,
} from './notification-image';

const DATA: NotificationImageData = {
  date: '2026-12-02',
  score: 8.2,
  type: 'montante',
  start: '08h25',
  end: '11h10',
  wave: 1.4,
  period: 11,
  wind: 8,
  windDir: 90,
  windScore: 9.5,
  weather: 'partly_cloudy',
  coef: 82,
  tides: [
    { minutes: 100, height: 4, type: 'high', coefficient: 78 },
    { minutes: 470, height: 1.2, type: 'low' },
    { minutes: 835, height: 4.1, type: 'high', coefficient: 82 },
    { minutes: 1205, height: 1.1, type: 'low' },
  ],
  sunriseMin: 505,
  sunsetMin: 1040,
};

const roundTrip = (data: NotificationImageData) =>
  parseNotificationImageParams(new URL(buildNotificationImageUrl('https://x.app', data)).searchParams);

describe('paramètres de l’image de notification', () => {
  it('aller-retour des paramètres', () => {
    expect(roundTrip(DATA)).toEqual(DATA);
  });

  it('aller-retour sans coefficient ni soleil', () => {
    const { sunriseMin: _r, sunsetMin: _s, ...rest } = DATA;
    void _r;
    void _s;
    const data = { ...rest, coef: null };
    expect(roundTrip(data)).toEqual(data);
  });

  it('vise la route de l’image', () => {
    expect(buildNotificationImageUrl('https://x.app', DATA).startsWith('https://x.app/api/notification-image?')).toBe(true);
  });

  it('refuse des paramètres invalides', () => {
    const params = () => new URL(buildNotificationImageUrl('https://x.app', DATA)).searchParams;
    const without = params();
    without.delete('s');
    expect(parseNotificationImageParams(without)).toBeNull();

    const badWeather = params();
    badWeather.set('c', 'neige');
    expect(parseNotificationImageParams(badWeather)).toBeNull();

    const badScore = params();
    badScore.set('s', 'abc');
    expect(parseNotificationImageParams(badScore)).toBeNull();

    const badDate = params();
    badDate.set('d', '02/12/2026');
    expect(parseNotificationImageParams(badDate)).toBeNull();
  });
});

describe('notificationImageBaseUrl', () => {
  it('vise le domaine de production', () => {
    expect(notificationImageBaseUrl({ APP_URL: 'https://surf.example/' })).toBe('https://surf.example');
    expect(
      notificationImageBaseUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'surf.vercel.app', VERCEL_URL: 'surf-abc.vercel.app' })
    ).toBe('https://surf.vercel.app');
  });

  it('ajoute https:// à un APP_URL sans schéma', () => {
    expect(notificationImageBaseUrl({ APP_URL: 'surf.exemple.fr' })).toBe('https://surf.exemple.fr');
    expect(notificationImageBaseUrl({ APP_URL: ' surf.exemple.fr/ ' })).toBe('https://surf.exemple.fr');
    expect(notificationImageBaseUrl({ APP_URL: 'http://localhost:3123' })).toBe('http://localhost:3123');
  });

  it("ignore un APP_URL d'un autre schéma que http(s)", () => {
    expect(notificationImageBaseUrl({ APP_URL: 'ftp://surf.exemple.fr' })).toBeNull();
    expect(
      notificationImageBaseUrl({ APP_URL: 'ftp://surf.exemple.fr', VERCEL_PROJECT_PRODUCTION_URL: 'surf.vercel.app' })
    ).toBe('https://surf.vercel.app');
  });

  it('ignore les adresses de déploiement protégées', () => {
    expect(notificationImageBaseUrl({ VERCEL_URL: 'surf-abc.vercel.app' })).toBeNull();
    expect(notificationImageBaseUrl({})).toBeNull();
  });
});

describe('imageDataFor', () => {
  const session = {
    globalScore: 8.2, waveAvg: 1.4, waveComment: 'Idéal', waveEnergy: 10, periodAvg: 11,
    periodComment: '11s - Bonne période', windAvg: 8, windComment: 'Offshore 8km/h', sunComment: 'Éclaircies',
    sessionType: 'montante', startStr: '08h25', endStr: '11h10',
    windDirection: 90, windScore: 9.5, weatherCondition: 'partly_cloudy' as const, weatherHourly: [],
  };
  const day = { date: '2026-12-02', tides: DATA.tides, sunriseMin: 505, sunsetMin: 1040, maxCoef: 82 };

  it('assemble les données de la session et du jour', () => {
    expect(imageDataFor(session, day)).toEqual(DATA);
  });

  it("renonce à l'image s'il manque une donnée d'affichage", () => {
    const { windDirection: _w, ...rest } = session;
    void _w;
    expect(imageDataFor(rest, day)).toBeNull();
    expect(imageDataFor(session, { ...day, tides: [] })).toBeNull();
  });

  describe('notificationImageUrlFor (cron)', () => {
    it('donne l’URL de l’image quand les marées sont fiables', () => {
      expect(notificationImageUrlFor(session, day, 'https://x.app', true)).toBe(
        buildNotificationImageUrl('https://x.app', DATA)
      );
    });

    it('ne construit rien sur des marées de secours', () => {
      expect(notificationImageUrlFor(session, day, 'https://x.app', false)).toBeUndefined();
    });

    it('ne construit rien sans session, sans domaine ou sans données d’affichage', () => {
      expect(notificationImageUrlFor(null, day, 'https://x.app', true)).toBeUndefined();
      expect(notificationImageUrlFor(session, day, null, true)).toBeUndefined();
      expect(notificationImageUrlFor(session, { ...day, tides: [] }, 'https://x.app', true)).toBeUndefined();
    });
  });
});

describe('bornes des paramètres (route publique)', () => {
  const params = () => new URL(buildNotificationImageUrl('https://x.app', DATA)).searchParams;
  const rejects = (key: string, value: string) => {
    const p = params();
    p.set(key, value);
    return parseNotificationImageParams(p);
  };

  it('refuse un lever ou un coucher hors de la journée', () => {
    expect(rejects('sr', '-1000000')).toBeNull();
    expect(rejects('ss', '1e9')).toBeNull();
    expect(rejects('sr', '1100')).toBeNull(); // après le coucher
  });

  it('refuse des marées hors de la veille et du lendemain, ou trop nombreuses', () => {
    expect(rejects('tr', '1000000000,1,L;470,1.2,L')).toBeNull();
    expect(rejects('tr', '100,50,H;470,1.2,L')).toBeNull();
    expect(rejects('tr', Array.from({ length: 13 }, (_, i) => `${i * 100},1,L`).join(';'))).toBeNull();
  });

  it('refuse des scores, angles et mesures hors bornes', () => {
    expect(rejects('s', '11')).toBeNull();
    expect(rejects('ws', '-1')).toBeNull();
    expect(rejects('wd', '1e6')).toBeNull();
    expect(rejects('h', '100')).toBeNull();
    expect(rejects('k', '500')).toBeNull();
  });

  it('refuse un texte libre à la place des horaires et du type', () => {
    expect(rejects('a', 'foo')).toBeNull();
    expect(rejects('b', '25h00')).toBeNull();
    expect(rejects('ty', 'Texte inventé')).toBeNull();
  });

  it('accepte toujours des données réelles', () => {
    expect(parseNotificationImageParams(params())).toEqual(DATA);
  });
});
