/**
 * Shared Intl plumbing for the render path. DOM-free so it runs under
 * vitest's node environment.
 */

import type { TimeFormat } from './types.js';

export type HourCycle = 'h12' | 'h23';

/**
 * Hour cycle to force, or undefined to let the locale decide. 'auto'
 * takes HA's profile only when the user chose 12 or 24 there: its
 * 'language'/'system' modes are HA's own guess, which can disagree
 * with the card's locale and would change output nobody asked to
 * change.
 */
export function resolveHourCycle(
  format: TimeFormat,
  haTimeFormat: string | undefined,
): HourCycle | undefined {
  const f = format === 'auto' ? haTimeFormat : format;
  return f === '12' ? 'h12' : f === '24' ? 'h23' : undefined;
}

/** Spread into time options. `hourCycle`, not `hour12`: engines have
 *  mapped `hour12: false` to h24 in 12-hour locales (midnight as
 *  24:05). */
export function hourCycleOpts(
  hc: HourCycle | undefined,
): Intl.DateTimeFormatOptions {
  return hc ? { hourCycle: hc } : {};
}

const DTF_CACHE = new Map<string, Intl.DateTimeFormat>();

/**
 * Cached `Intl.DateTimeFormat`. Constructing one costs ~60× a
 * `format()` call, and render() formats several strings per marker
 * on every 1 Hz tick — on a low-end wall tablet that adds up to
 * milliseconds per frame.
 */
export function dateTimeFormat(
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`;
  let f = DTF_CACHE.get(key);
  if (!f) {
    // Keys multiply by every zone the pointer hovers; cap like the
    // card's tz lookup cache rather than grow for the tab's lifetime.
    if (DTF_CACHE.size >= 1000) DTF_CACHE.clear();
    f = new Intl.DateTimeFormat(locale, options);
    DTF_CACHE.set(key, f);
  }
  return f;
}

// IANA renames: the dataset and newer HA installs use the new names,
// which older ICU builds (iOS 15 iPads, aging Android WebViews) reject.
// The old names remain valid links in every tzdata release.
const TZ_LEGACY_NAMES: Record<string, string> = {
  'Europe/Kyiv': 'Europe/Kiev', // tzdata 2022b
  'Pacific/Kanton': 'Pacific/Enderbury', // 2021b
  'America/Nuuk': 'America/Godthab', // 2020a
  'Asia/Yangon': 'Asia/Rangoon', // 2016b
};

function intlAcceptsTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Uncached core of supportedTimeZone; `accepts` is injectable so
 *  tests can stand in for an older ICU. */
export function pickTimeZone(
  tz: string,
  accepts: (tz: string) => boolean = intlAcceptsTimeZone,
): string | null {
  if (accepts(tz)) return tz;
  const legacy = TZ_LEGACY_NAMES[tz];
  return legacy && accepts(legacy) ? legacy : null;
}

const TZ_CACHE = new Map<string, string | null>();

/**
 * `tz` if this browser's Intl knows it, else its pre-rename name,
 * else null. Same idea as validateLocale: an unknown zone ID throws
 * RangeError, and inside render() that blanks the whole card on
 * every tick. Callers pick their own fallback (browser zone for the
 * main clock, no time for a marker — a wrong time is worse than none).
 */
export function supportedTimeZone(tz: string): string | null {
  let v = TZ_CACHE.get(tz);
  if (v === undefined) {
    v = pickTimeZone(tz);
    if (v !== tz) {
      console.warn(
        `geo-clock-card: time zone "${tz}" is unknown to this browser` +
          (v ? ` — using "${v}"` : ''),
      );
    }
    TZ_CACHE.set(tz, v);
  }
  return v;
}
