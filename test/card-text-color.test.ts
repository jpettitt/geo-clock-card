import { describe, expect, it } from 'vitest';
import src from '../src/geo-clock-card.ts?raw';

// All card text sits on the dark map or a dark popup. The theme's text
// color is dark in light themes, which made the readout unreadable.
describe('card text color', () => {
  it('does not follow the theme text color', () => {
    expect(src).not.toContain('--primary-text-color');
  });
});
