import { describe, it, expect } from 'vitest';
import {
  dateTimeFormat,
  hourCycleOpts,
  pickTimeZone,
  resolveHourCycle,
  supportedTimeZone,
  type HourCycle,
} from '../src/intl.js';

describe('dateTimeFormat', () => {
  it('returns the same formatter for equal locale + options', () => {
    const a = dateTimeFormat('en-GB', { hour: 'numeric', timeZone: 'UTC' });
    const b = dateTimeFormat('en-GB', { hour: 'numeric', timeZone: 'UTC' });
    expect(a).toBe(b);
    expect(dateTimeFormat('en-US', { hour: 'numeric', timeZone: 'UTC' })).not.toBe(a);
    expect(dateTimeFormat('en-GB', { hour: 'numeric', timeZone: 'Asia/Tokyo' })).not.toBe(a);
  });

  it('formats like a fresh Intl.DateTimeFormat', () => {
    const d = new Date('2024-07-15T18:00:00Z');
    const opts = { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' } as const;
    expect(dateTimeFormat('en-US', opts).format(d)).toBe(
      new Intl.DateTimeFormat('en-US', opts).format(d),
    );
  });
});

describe('pickTimeZone', () => {
  // Stand-in for an older ICU that predates the 2022 Kyiv rename.
  const oldIcu = (tz: string) => tz !== 'Europe/Kyiv' && tz !== 'America/Ciudad_Juarez';

  it('keeps a zone the runtime knows', () => {
    expect(pickTimeZone('Europe/Kyiv')).toBe('Europe/Kyiv');
  });

  it('falls back to the pre-rename name', () => {
    expect(pickTimeZone('Europe/Kyiv', oldIcu)).toBe('Europe/Kiev');
  });

  it('returns null for a zone with no older name', () => {
    expect(pickTimeZone('America/Ciudad_Juarez', oldIcu)).toBeNull();
  });

  it('every legacy name is itself a valid zone', () => {
    for (const tz of ['Europe/Kyiv', 'Pacific/Kanton', 'America/Nuuk', 'Asia/Yangon']) {
      const legacy = pickTimeZone(tz, (t) => t !== tz);
      expect(legacy, tz).not.toBeNull();
      expect(() => new Intl.DateTimeFormat('en-US', { timeZone: legacy! })).not.toThrow();
    }
  });
});

describe('supportedTimeZone', () => {
  it('passes valid zones through and rejects unknown ones', () => {
    expect(supportedTimeZone('Asia/Kolkata')).toBe('Asia/Kolkata');
    expect(supportedTimeZone('Mars/Olympus_Mons')).toBeNull();
  });
});

describe('resolveHourCycle', () => {
  const HA_VALUES = [undefined, 'language', 'system', '12', '24', 'bogus'];

  it('an explicit card setting wins over every HA profile value', () => {
    for (const ha of HA_VALUES) {
      expect(resolveHourCycle('12', ha), String(ha)).toBe('h12');
      expect(resolveHourCycle('24', ha), String(ha)).toBe('h23');
    }
  });

  it('auto follows only an explicit 12 or 24 in the HA profile', () => {
    expect(resolveHourCycle('auto', '12')).toBe('h12');
    expect(resolveHourCycle('auto', '24')).toBe('h23');
    for (const ha of [undefined, 'language', 'system', 'bogus']) {
      expect(resolveHourCycle('auto', ha), String(ha)).toBeUndefined();
    }
  });
});

describe('hourCycleOpts', () => {
  // Latin-digit locales with each default: 12-hour (en-US, ko-KR) and
  // 24-hour (en-GB, de-DE, fr-FR, ja-JP).
  const LOCALES = ['en-US', 'ko-KR', 'en-GB', 'de-DE', 'fr-FR', 'ja-JP'];
  const evening = new Date('2024-07-15T21:15:00Z');
  const midnight = new Date('2024-07-15T00:05:00Z');
  const fmt = (locale: string, hc: HourCycle | undefined, d: Date) =>
    dateTimeFormat(locale, {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'UTC',
      ...hourCycleOpts(hc),
    }).format(d);

  it('adds nothing when no cycle is forced, so the locale decides', () => {
    expect(hourCycleOpts(undefined)).toEqual({});
    expect(fmt('en-US', undefined, evening)).toMatch(/9:15/);
    expect(fmt('en-GB', undefined, evening)).toMatch(/21:15/);
  });

  it('h23 gives 24-hour time in every locale, midnight as 0 not 24', () => {
    for (const loc of LOCALES) {
      expect(fmt(loc, 'h23', evening), loc).toMatch(/^21:15$/);
      expect(fmt(loc, 'h23', midnight), loc).toMatch(/^0?0:05$/);
    }
  });

  it('h12 gives 12-hour time in every locale', () => {
    for (const loc of LOCALES) {
      const s = fmt(loc, 'h12', evening);
      expect(s, loc).toMatch(/9:15/);
      expect(s, loc).not.toMatch(/21/);
      expect(fmt(loc, 'h12', midnight), loc).toMatch(/12:05/);
    }
  });
});
