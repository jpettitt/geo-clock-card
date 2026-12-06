import { describe, it, expect } from 'vitest';
import { hassChangeAffects } from '../src/hass-change.js';
import type { HassLike } from '../src/types.js';

const config = { latitude: 37.7, longitude: -122.4, time_zone: 'America/Los_Angeles' };
const marker = { attributes: { latitude: 51.5, longitude: -0.1 } };
const other = { attributes: { temperature: 20 } };
const base: HassLike = { config, states: { 'person.a': marker, 'sensor.t': other } };

// HA's update shape: a new hass and states map, a new object only for
// the entity that changed, everything else carried over by reference.
const withState = (id: string, s: object): HassLike => ({
  ...base,
  states: { ...base.states, [id]: s },
});

describe('hassChangeAffects', () => {
  it('ignores state changes of entities the card does not read', () => {
    expect(
      hassChangeAffects(base, withState('sensor.t', { attributes: { temperature: 21 } }), ['person.a']),
    ).toBe(false);
  });

  it('reacts to a watched entity changing', () => {
    expect(
      hassChangeAffects(base, withState('person.a', { attributes: { latitude: 48.9, longitude: 2.3 } }), ['person.a']),
    ).toBe(true);
  });

  it('reacts to a watched entity appearing or disappearing', () => {
    const { 'person.a': _gone, ...rest } = base.states!;
    expect(hassChangeAffects(base, { ...base, states: rest }, ['person.a'])).toBe(true);
    expect(hassChangeAffects({ ...base, states: rest }, base, ['person.a'])).toBe(true);
  });

  it('reacts to the home location, time zone or name changing', () => {
    for (const patch of [
      { latitude: 0 },
      { longitude: 0 },
      { time_zone: 'Europe/Paris' },
      { location_name: 'Cabin' },
    ]) {
      expect(hassChangeAffects(base, { ...base, config: { ...config, ...patch } }, []), JSON.stringify(patch)).toBe(true);
    }
  });

  it('ignores a replaced config object with the same fields', () => {
    expect(hassChangeAffects(base, { ...base, config: { ...config } }, [])).toBe(false);
  });

  it('reacts to the profile time format changing', () => {
    const at = (time_format?: string): HassLike => ({ ...base, locale: { time_format } });
    expect(hassChangeAffects(at('language'), at('24'), [])).toBe(true);
    expect(hassChangeAffects(at('24'), at('12'), [])).toBe(true);
    expect(hassChangeAffects(base, at('24'), [])).toBe(true);
    // A replaced locale object with the same setting is not a change.
    expect(hassChangeAffects(at('24'), at('24'), [])).toBe(false);
  });

  it('treats the first and a removed hass as changes', () => {
    expect(hassChangeAffects(undefined, base, [])).toBe(true);
    expect(hassChangeAffects(base, undefined, [])).toBe(true);
  });
});
