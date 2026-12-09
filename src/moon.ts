// Sublunar point, lunar phase, and the shape of the moon marker.
//
// Position: the Astronomical Almanac's low-precision lunar series
// (ecliptic longitude ±0.3°, latitude ±0.2°). Against JPL Horizons the
// sublunar point is within 0.2° from 2000 to 2038 (test/moon.test.ts):
// about one pixel of the card's 2048 px working map.

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);

export interface LatLon {
  /** degrees, positive north */
  lat: number;
  /** degrees, positive east, in [-180, 180] */
  lon: number;
}

const wrap180 = (deg: number): number =>
  ((((deg + 180) % 360) + 360) % 360) - 180;
const sind = (deg: number): number => Math.sin(deg * DEG);

/** The point on Earth with the Moon at its zenith. */
export function sublunarPoint(date: Date): LatLon {
  // UTC stands in for UT1 (< 0.9 s apart, ~0.004° of rotation).
  const d = (date.getTime() - J2000_MS) / 86400000;
  const T = d / 36525;
  const lambda =
    218.32 +
    481267.881 * T +
    6.29 * sind(135.0 + 477198.87 * T) -
    1.27 * sind(259.3 - 413335.36 * T) +
    0.66 * sind(235.7 + 890534.22 * T) +
    0.21 * sind(269.9 + 954397.74 * T) -
    0.19 * sind(357.5 + 35999.05 * T) -
    0.11 * sind(186.5 + 966404.03 * T);
  const beta =
    5.13 * sind(93.3 + 483202.02 * T) +
    0.28 * sind(228.2 + 960400.89 * T) -
    0.28 * sind(318.3 + 6003.15 * T) -
    0.17 * sind(217.6 - 407332.21 * T);
  const eps = (23.439291 - 0.0130042 * T) * DEG;
  const l = lambda * DEG;
  const b = beta * DEG;
  const ra =
    Math.atan2(
      Math.sin(l) * Math.cos(eps) - Math.tan(b) * Math.sin(eps),
      Math.cos(l),
    ) * RAD;
  const dec =
    Math.asin(
      Math.sin(b) * Math.cos(eps) + Math.cos(b) * Math.sin(eps) * Math.sin(l),
    ) * RAD;
  const gmst = 280.46061837 + 360.98564736629 * d;
  return { lat: dec, lon: wrap180(ra - gmst) };
}

/**
 * Lit fraction of the Moon's disc, 0 (new) to 1 (full). The sublunar and
 * subsolar points are the directions of the Moon and the Sun from the
 * Earth's centre, so the arc between them is the elongation e, and the
 * lit fraction is (1 − cos e) / 2. That treats the Sun as infinitely far
 * away; the error is under 0.002.
 */
export function moonIllumination(moon: LatLon, sun: LatLon): number {
  const cosE =
    sind(moon.lat) * sind(sun.lat) +
    Math.cos(moon.lat * DEG) * Math.cos(sun.lat * DEG) * Math.cos((sun.lon - moon.lon) * DEG);
  return (1 - Math.max(-1, Math.min(1, cosE))) / 2;
}

/**
 * Direction of the Sun from the Moon on the map, in degrees clockwise from
 * east (screen y points down): an SVG rotate() angle for a glyph whose lit
 * side is drawn toward +x.
 *
 * It is the first step of the great circle from the sublunar point to the
 * subsolar point, which is the side the Sun lights as seen from under the
 * Moon. The map stretches east-west by 1/cos(lat), so the east component
 * is scaled by that before it becomes a screen angle.
 */
export function sunwardAngle(moon: LatLon, sun: LatLon): number {
  const p1 = moon.lat * DEG;
  const p2 = sun.lat * DEG;
  const dl = (sun.lon - moon.lon) * DEG;
  const east = Math.cos(p2) * Math.sin(dl);
  const north =
    Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  // The Moon stays within ~29° of the equator, so cos(p1) is never near 0.
  return Math.atan2(-north, east / Math.cos(p1)) * RAD;
}

/**
 * Lit fraction to draw. A true 7% crescent is under 1 px wide on the 24 px
 * marker, so from 3% to 20% the marker shows 20% (and from 80% to 97% it
 * shows 80%). Below 3% it is all shadow; above 97% it is all lit.
 */
export function drawnIllumination(k: number): number {
  if (k < 0.03) return 0;
  if (k > 0.97) return 1;
  return Math.min(0.8, Math.max(0.2, k));
}

/**
 * SVG path of the lit part of a disc of radius r centred on 0,0, with the
 * lit side toward +x and lit fraction k. The terminator is half an ellipse
 * with semi-axis |1 − 2k|·r: it bulges toward the lit limb for a crescent
 * (k < 0.5) and away from it for a gibbous moon.
 */
export function litPath(r: number, k: number): string {
  const rx = +(Math.abs(1 - 2 * k) * r).toFixed(3);
  return `M0,${-r} A${r},${r} 0 0 1 0,${r} A${rx},${r} 0 0 ${k < 0.5 ? 0 : 1} 0,${-r} Z`;
}
