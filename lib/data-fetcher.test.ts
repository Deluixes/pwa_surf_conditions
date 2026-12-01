import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseMarine, parseForecast, parseTides, getTideData } from './data-fetcher';

describe('parseMarine', () => {
  const json = {
    hourly: {
      time: ['2026-12-01T10:00', '2026-12-01T11:00', '2026-12-01T12:00', '2026-12-02T10:00'],
      swell_wave_height: [1.0, null, 2.0, 1.5],
      swell_wave_period: [10, 11, 12, null],
    },
  };

  it('regroupe les heures par date du fuseau de Paris', () => {
    const r = parseMarine(json);
    expect(Object.keys(r).sort()).toEqual(['2026-12-01', '2026-12-02']);
    expect(r['2026-12-01'].date).toBe('2026-12-01');
    expect(r['2026-12-01'].dateFormatted).toBe('Mardi 1 décembre');
  });

  it('ignore les heures sans valeur au lieu de les compter à 0', () => {
    const d = parseMarine(json)['2026-12-01'];
    expect(d.times).toEqual(['2026-12-01T10:00', '2026-12-01T12:00']);
    expect(d.heights).toEqual([1.0, 2.0]);
    expect(d.avg).toBe(1.5);
    expect(d.max).toBe(2.0);
    expect(d.periodAvg).toBe(11);
  });

  it('donne une journée vide si aucune heure n\'est exploitable', () => {
    const d = parseMarine(json)['2026-12-02'];
    expect(d.heights).toEqual([]);
    expect(d.max).toBe(0);
  });
});

describe('parseForecast', () => {
  const json = {
    hourly: {
      time: ['2026-12-01T10:00', '2026-12-01T11:00', '2026-12-01T12:00'],
      wind_speed_10m: [10, 20, null],
      wind_direction_10m: [350, 10, 90],
    },
    daily: {
      time: ['2026-12-01', '2026-12-02'],
      weather_code: [0, 61],
      sunrise: ['2026-12-01T08:25', '2026-12-02T08:26'],
      sunset: ['2026-12-01T17:20', '2026-12-02T17:20'],
    },
  };

  it('indexe le vent par date et fait une moyenne vectorielle de la direction', () => {
    const { windData } = parseForecast(json);
    const d = windData['2026-12-01'];
    expect(d.speeds).toEqual([10, 20]);
    expect(d.max).toBe(20);
    expect(d.avg).toBe(15);
    // 350° (10 km/h) et 10° (20 km/h) : un peu à l'est du nord, surtout pas sud
    const ecartAuNord = Math.min(d.avgDirection, 360 - d.avgDirection);
    expect(ecartAuNord).toBeLessThan(5);
  });

  it('indexe la météo par date', () => {
    const { weatherData } = parseForecast(json);
    expect(weatherData['2026-12-01'].condition).toBe('sunny');
    expect(weatherData['2026-12-02'].condition).toBe('rainy');
  });

  it('indexe lever et coucher du soleil par date, en heure locale murale', () => {
    const { sunTimes } = parseForecast(json);
    expect(sunTimes['2026-12-01'].sunrise.getTime()).toBe(new Date('2026-12-01T08:25').getTime());
  });
});

// Lignes réelles de maree.info/143 (Capbreton), relevées le 01/12/2026
const ROW_01 =
  '<tr class="MJ MJ0" id="MareeJours_0" title="UTC+1"><th><a>Mar.<br><b>01</b></a></th><td>03h20<br><b>09h52</b><br>16h08<br><b>22h41</b></td><td>1,31m<br><b>3,69m</b><br>1,21m<br><b>3,37m</b></td><td>&nbsp;<br><b>58</b><br>&nbsp;<br><b>55</b></td></tr>';
const ROW_02 =
  '<tr class="MJ MJ1" id="MareeJours_1" title="UTC+1"><th><a>Mer.<br><b>02</b></a></th><td>04h27<br><b>11h06</b><br>17h18<br><b>23h51</b></td><td>1,40m<br><b>3,58m</b><br>1,29m<br><b>3,37m</b></td><td>&nbsp;<br><b>53</b><br>&nbsp;<br><b>52</b></td></tr>';
const ROW_03_TROIS_MAREES =
  '<tr class="MJ MJ0" id="MareeJours_2" title="UTC+1"><th><a>Jeu.<br><b>03</b></a></th><td>05h37<br><b>12h16</b><br>18h25</td><td>1,41m<br><b>3,56m</b><br>1,29m</td><td>&nbsp;<br><b>53</b><br>&nbsp;</td></tr>';
const HEADER = '<tr class="MJE"><th>&nbsp;Date&nbsp;</th><th>&nbsp;Heure&nbsp;</th><th>Hauteur</th><th>Coeff.</th></tr>';
const page = (...rows: string[]) => `<table>${HEADER}${rows.join('')}</table>`;

describe('parseTides', () => {
  it('lit les marées des jours demandés, à leur date', () => {
    const events = parseTides(page(ROW_01, ROW_02, ROW_03_TROIS_MAREES), '2026-12-01', 2);
    expect(events).toHaveLength(8);
    expect(new Set(events.map((e) => e.date))).toEqual(new Set(['2026-12-01', '2026-12-02']));
  });

  it("garde l'heure murale de Paris", () => {
    const [first] = parseTides(page(ROW_01), '2026-12-01', 1);
    expect(first.time.getTime()).toBe(new Date('2026-12-01T03:20').getTime());
  });

  it('reconnaît les pleines mers au gras de la page, avec leur coefficient', () => {
    const events = parseTides(page(ROW_01), '2026-12-01', 1);
    expect(events.map((e) => `${e.type}:${e.height}:${e.coefficient ?? '-'}`)).toEqual([
      'low:1.31:-',
      'high:3.69:58',
      'low:1.21:-',
      'high:3.37:55',
    ]);
  });

  it('reconnaît une pleine mer de morte-eau sous 3 m', () => {
    const neap = ROW_01.replace('<b>3,37m</b>', '<b>2,95m</b>');
    const last = parseTides(page(neap), '2026-12-01', 1).at(-1)!;
    expect(last.type).toBe('high');
    expect(last.height).toBe(2.95);
  });

  it('gère un jour à trois marées sans décaler les suivants', () => {
    const events = parseTides(page(ROW_03_TROIS_MAREES, ROW_01.replace('<b>01</b>', '<b>04</b>')), '2026-12-03', 2);
    expect(events.filter((e) => e.date === '2026-12-03')).toHaveLength(3);
    expect(events.filter((e) => e.date === '2026-12-04')).toHaveLength(4);
  });

  it('passe au mois suivant', () => {
    const row30 = ROW_02.replace('<b>02</b>', '<b>30</b>');
    const events = parseTides(page(row30, ROW_01), '2026-11-30', 2);
    expect(events[0].date).toBe('2026-11-30');
    expect(events.at(-1)!.date).toBe('2026-12-01');
  });

  it('trie les marées par heure', () => {
    const events = parseTides(page(ROW_02, ROW_01), '2026-12-01', 2);
    const times = events.map((e) => e.time.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});

describe('mer totale et rafales', () => {
  it('donne le maximum de la mer totale, indépendamment des trous de la houle', () => {
    const r = parseMarine({
      hourly: {
        time: ['2026-12-01T10:00', '2026-12-01T11:00', '2026-12-01T12:00'],
        swell_wave_height: [1.0, null, 1.2],
        swell_wave_period: [10, 10, 10],
        wave_height: [1.5, 3.4, null],
      },
    });
    expect(r['2026-12-01'].seaMax).toBe(3.4);
  });

  it('donne le maximum des rafales', () => {
    const { windData } = parseForecast({
      hourly: {
        time: ['2026-12-01T10:00', '2026-12-01T11:00'],
        wind_speed_10m: [20, 25],
        wind_direction_10m: [270, 270],
        wind_gusts_10m: [45, null],
      },
      daily: {},
    });
    expect(windData['2026-12-01'].gustMax).toBe(45);
  });
});

describe('getTideData : source des marées', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const stubFetch = (impl: () => Promise<Response>) => vi.stubGlobal('fetch', vi.fn(impl));

  it('indique maree.info quand le relevé est exploitable', async () => {
    stubFetch(async () => new Response(page(ROW_01, ROW_02)));
    const r = await getTideData(2, '2026-12-01');
    expect(r.source).toBe('maree.info');
    expect(r.events).toHaveLength(8);
  });

  it('bascule sur des marées de secours, sans coefficient, si maree.info est injoignable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    stubFetch(async () => {
      throw new Error('réseau');
    });
    const r = await getTideData(2, '2026-12-01');
    expect(r.source).toBe('fallback');
    expect(r.events.length).toBeGreaterThan(0);
    expect(r.events.every((e) => e.coefficient === undefined)).toBe(true);
  });

  it('bascule sur des marées de secours si la page ne contient plus de marées', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    stubFetch(async () => new Response('<html>page modifiée</html>'));
    expect((await getTideData(2, '2026-12-01')).source).toBe('fallback');
  });
});

describe('météo horaire', () => {
  it('garde la météo heure par heure, par date', () => {
    const { weatherData } = parseForecast({
      hourly: {
        time: ['2026-12-01T10:00', '2026-12-01T11:00', '2026-12-01T12:00'],
        wind_speed_10m: [10, 10, 10],
        wind_direction_10m: [90, 90, 90],
        weather_code: [0, 61, null],
      },
      daily: { time: ['2026-12-01'], weather_code: [2] },
    });
    const day = weatherData['2026-12-01'];
    expect(day.condition).toBe('partly_cloudy');
    expect(day.hourly).toEqual({
      times: ['2026-12-01T10:00', '2026-12-01T11:00'],
      conditions: ['sunny', 'rainy'],
    });
  });
});
