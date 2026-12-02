import type { HassLike } from './types.js';

/**
 * Whether a new `hass` changes anything the card renders. HA hands
 * every card a fresh `hass` on each state change of ANY entity —
 * several per second on a busy install — but replaces only the
 * changed entity's state object and keeps the rest by reference, so
 * an identity check per watched entity is enough.
 */
export function hassChangeAffects(
  prev: HassLike | undefined,
  next: HassLike | undefined,
  entityIds: readonly string[],
): boolean {
  if (!prev || !next) return prev !== next;
  const a = prev.config;
  const b = next.config;
  if (
    a !== b &&
    (a?.latitude !== b?.latitude ||
      a?.longitude !== b?.longitude ||
      a?.time_zone !== b?.time_zone ||
      a?.location_name !== b?.location_name)
  ) {
    return true;
  }
  // Profile "Time format" — timeFormat: auto follows it.
  if (prev.locale?.time_format !== next.locale?.time_format) return true;
  return entityIds.some((id) => prev.states?.[id] !== next.states?.[id]);
}
