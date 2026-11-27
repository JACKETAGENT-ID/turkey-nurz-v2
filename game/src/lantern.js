// The turkey's lantern: a circle of warm light in a dark pantry. Darkness is the
// turkey's friend — outside the lantern's glow the cook's eyes are weaker, and a
// sneaking turkey shields the flame and shrinks the light (and the risk).
import { LANTERN_RADIUS, LANTERN_SNEAK_RADIUS } from './config.js';

/** The lantern's light radius right now: smaller while the turkey sneaks. */
export function lanternRadius(sneaking) {
  return sneaking ? LANTERN_SNEAK_RADIUS : LANTERN_RADIUS;
}

/** Distance from the turkey at which the cook's sight fades in the dark. */
export function sightRangeInDark(baseSight, distanceFromLantern, sneaking) {
  const radius = lanternRadius(sneaking);
  if (distanceFromLantern <= radius) return baseSight;
  // Beyond the lantern's glow the cook can barely make the turkey out.
  return baseSight * 0.55;
}
