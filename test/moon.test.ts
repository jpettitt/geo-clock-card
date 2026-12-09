import { describe, it, expect } from 'vitest';
import {
  sublunarPoint,
  moonIllumination,
  sunwardAngle,
  drawnIllumination,
  litPath,
  type LatLon,
} from '../src/moon.js';
import { subsolarPoint } from '../src/sun.js';
import { horizonsEpochs, separationDeg } from './horizons.js';

const epochs = horizonsEpochs();

describe('sublunarPoint', () => {
  it('has the full set of Horizons epochs', () => {
    expect(epochs).toHaveLength(20);
  });

  it('is within 0.25° of JPL Horizons, 2000–2038', () => {
    for (const e of epochs) {
      const sep = separationDeg(sublunarPoint(e.date), e.moon);
      expect(sep, e.date.toISOString()).toBeLessThan(0.25);
    }
  });

  it('returns longitude in [-180, 180]', () => {
    for (let h = 0; h < 48; h++) {
      const { lon } = sublunarPoint(new Date(Date.UTC(2026, 11, 6, h)));
      expect(lon).toBeGreaterThanOrEqual(-180);
      expect(lon).toBeLessThanOrEqual(180);
    }
  });
});

describe('moonIllumination', () => {
  it('matches the Horizons illuminated fraction within 0.01', () => {
    for (const e of epochs) {
      const k = moonIllumination(sublunarPoint(e.date), subsolarPoint(e.date));
      expect(Math.abs(k - e.moonIllum), e.date.toISOString()).toBeLessThan(0.01);
    }
  });

  it('is 0 with the Sun and Moon together and 1 with them opposite', () => {
    const p = { lat: 10, lon: 40 };
    expect(moonIllumination(p, p)).toBeCloseTo(0, 12);
    expect(moonIllumination(p, { lat: -10, lon: -140 })).toBeCloseTo(1, 12);
  });
});

/** Bearing from a to b as local (east, north) components, from 3D vectors:
 *  an independent route to the same direction as sunwardAngle's formula. */
function tangentEN(a: LatLon, b: LatLon): { e: number; n: number } {
  const r = Math.PI / 180;
  const v = (p: LatLon) => [
    Math.cos(p.lat * r) * Math.cos(p.lon * r),
    Math.cos(p.lat * r) * Math.sin(p.lon * r),
    Math.sin(p.lat * r),
  ];
  const A = v(a);
  const B = v(b);
  const dot = A[0] * B[0] + A[1] * B[1] + A[2] * B[2];
  const t = [B[0] - dot * A[0], B[1] - dot * A[1], B[2] - dot * A[2]];
  const east = [-Math.sin(a.lon * r), Math.cos(a.lon * r), 0];
  const north = [
    -Math.sin(a.lat * r) * Math.cos(a.lon * r),
    -Math.sin(a.lat * r) * Math.sin(a.lon * r),
    Math.cos(a.lat * r),
  ];
  return {
    e: t[0] * east[0] + t[1] * east[1] + t[2] * east[2],
    n: t[0] * north[0] + t[1] * north[1] + t[2] * north[2],
  };
}

describe('sunwardAngle', () => {
  it('points east, west, north and south on the map', () => {
    expect(sunwardAngle({ lat: 0, lon: 0 }, { lat: 0, lon: 60 })).toBeCloseTo(0, 9);
    expect(Math.abs(sunwardAngle({ lat: 0, lon: 0 }, { lat: 0, lon: -60 }))).toBeCloseTo(180, 9);
    // Screen y points down, so north is -90.
    expect(sunwardAngle({ lat: -10, lon: 20 }, { lat: 15, lon: 20 })).toBeCloseTo(-90, 9);
    expect(sunwardAngle({ lat: 15, lon: 20 }, { lat: -10, lon: 20 })).toBeCloseTo(90, 9);
  });

  it('takes the short way across the ±180° seam', () => {
    // Sun 20° east of the Moon, across the seam.
    expect(sunwardAngle({ lat: 0, lon: 170 }, { lat: 0, lon: -170 })).toBeCloseTo(0, 9);
  });

  it('matches the great-circle direction, stretched east-west by 1/cos(lat)', () => {
    for (const e of epochs) {
      const moon = sublunarPoint(e.date);
      const sun = subsolarPoint(e.date);
      // Near full moon the direction is undefined, and the glyph draws no
      // shadow there anyway (drawnIllumination → 1).
      if (moonIllumination(moon, sun) > 0.97) continue;
      const { e: east, n: north } = tangentEN(moon, sun);
      const want =
        (Math.atan2(-north, east / Math.cos((moon.lat * Math.PI) / 180)) * 180) / Math.PI;
      const got = sunwardAngle(moon, sun);
      const diff = ((((got - want + 180) % 360) + 360) % 360) - 180;
      expect(Math.abs(diff), e.date.toISOString()).toBeLessThan(1e-6);
    }
  });
});

describe('drawnIllumination', () => {
  it('shows no shadow near full and no light near new', () => {
    expect(drawnIllumination(0)).toBe(0);
    expect(drawnIllumination(0.029)).toBe(0);
    expect(drawnIllumination(0.98)).toBe(1);
    expect(drawnIllumination(1)).toBe(1);
  });

  it('draws a thin crescent at 20% and a fat gibbous at 80%', () => {
    expect(drawnIllumination(0.03)).toBe(0.2);
    expect(drawnIllumination(0.07)).toBe(0.2);
    expect(drawnIllumination(0.5)).toBe(0.5);
    expect(drawnIllumination(0.93)).toBe(0.8);
  });

  it('never decreases as the lit fraction grows', () => {
    let prev = -1;
    for (let k = 0; k <= 1.0001; k += 0.001) {
      const d = drawnIllumination(k);
      expect(d).toBeGreaterThanOrEqual(prev);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(1);
      prev = d;
    }
  });
});

describe('litPath', () => {
  // Area of the path from its own arcs: the lit half-disc, plus or minus
  // the half-ellipse between the terminator and the centre line.
  function litArea(d: string, r: number): number {
    const m = /^M0,-?[\d.]+ A[\d.]+,[\d.]+ 0 0 1 0,[\d.]+ A([\d.]+),[\d.]+ 0 0 ([01]) 0,-?[\d.]+ Z$/.exec(d);
    if (!m) throw new Error(`unexpected path ${d}`);
    const rx = Number(m[1]);
    const sign = m[2] === '1' ? 1 : -1;
    return (Math.PI * r * r) / 2 + (sign * Math.PI * rx * r) / 2;
  }

  it('lights the fraction of the disc it is given', () => {
    const r = 12;
    for (let k = 0; k <= 1.0001; k += 0.05) {
      const area = litArea(litPath(r, k), r);
      expect(area / (Math.PI * r * r)).toBeCloseTo(k, 3);
    }
  });
});
