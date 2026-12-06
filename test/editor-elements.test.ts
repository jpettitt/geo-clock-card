import { describe, expect, it } from 'vitest';
import src from '../src/geo-clock-card-editor.ts?raw';

// HA removes internal form elements without notice (ha-textfield,
// ha-formfield), and the editor then draws blank fields. Only these
// HA elements are allowed; anything else must be a native element.
const ALLOWED = new Set(['ha-selector', 'ha-expansion-panel']);

describe('card editor', () => {
  it('uses no HA element outside the allowed set', () => {
    const tags = new Set([...src.matchAll(/<(ha-[a-z-]+)/g)].map((m) => m[1]));
    expect(tags.size).toBeGreaterThan(0);
    expect([...tags].filter((t) => !ALLOWED.has(t))).toEqual([]);
  });
});
