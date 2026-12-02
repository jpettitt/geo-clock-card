import { describe, it, expect } from 'vitest';
import { dateTimeFormat, pickTimeZone, supportedTimeZone } from '../src/intl.js';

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
