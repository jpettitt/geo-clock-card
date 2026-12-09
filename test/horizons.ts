// Parser for the raw JPL Horizons responses in test/fixtures/horizons/
// (see the README there for how they were fetched).
import moonTxt from './fixtures/horizons/moon.txt?raw';
import sunTxt from './fixtures/horizons/sun.txt?raw';
import gastTxt from './fixtures/horizons/gast.txt?raw';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Rows between $$SOE and $$EOE, keyed by the UT date column. */
function rows(txt: string): Map<string, string[]> {
  const body = txt.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!body) throw new Error('no $$SOE..$$EOE block');
  const out = new Map<string, string[]>();
  for (const line of body.trim().split('\n')) {
    const cols = line.split(',').map((s) => s.trim());
    out.set(cols[0], cols);
  }
  return out;
}

function parseUt(s: string): Date {
  const m = /^(\d{4})-(\w{3})-(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(s);
  if (!m) throw new Error(`bad Horizons date: ${s}`);
  return new Date(Date.UTC(+m[1], MONTHS.indexOf(m[2]), +m[3], +m[4], +m[5], +m[6]));
}

const wrap180 = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;

export interface HorizonsEpoch {
  date: Date;
  moon: { lat: number; lon: number };
  sun: { lat: number; lon: number };
  /** Moon's illuminated fraction, 0..1. */
  moonIllum: number;
}

export function horizonsEpochs(): HorizonsEpoch[] {
  const moon = rows(moonTxt);
  const sun = rows(sunTxt);
  const gast = rows(gastTxt);
  return [...moon.entries()].map(([key, m]) => {
    const s = sun.get(key);
    const g = gast.get(key);
    if (!s || !g) throw new Error(`epoch ${key} missing from sun/gast`);
    const gastDeg = Number(g[3]) * 15; // hours → degrees
    return {
      date: parseUt(key),
      moon: { lat: Number(m[4]), lon: wrap180(Number(m[3]) - gastDeg) },
      sun: { lat: Number(s[4]), lon: wrap180(Number(s[3]) - gastDeg) },
      moonIllum: Number(m[5]) / 100,
    };
  });
}

/** Great-circle separation in degrees. */
export function separationDeg(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const r = Math.PI / 180;
  const c =
    Math.sin(a.lat * r) * Math.sin(b.lat * r) +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.cos((a.lon - b.lon) * r);
  return Math.acos(Math.max(-1, Math.min(1, c))) / r;
}
