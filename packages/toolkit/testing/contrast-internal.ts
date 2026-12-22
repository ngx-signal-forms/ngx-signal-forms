// Internal-only color math for the toolkit's own browser specs, imported by a
// relative path and never re-exported from `index.ts`. axe cannot resolve
// translucent or transparent paints (see `logIncompleteResults` in `a11y.ts`),
// so specs read computed colors and measure the WCAG ratio themselves.

type Rgba = readonly [number, number, number, number];

/**
 * Parses a computed color: `rgb()`, `rgba()` (comma syntax, as
 * `getComputedStyle` returns it) or `color(srgb ...)` (how Chromium
 * serializes a resolved `color-mix()`). Channels come back on a 0-255 scale.
 */
export function parseColor(value: string): Rgba {
  const srgb =
    /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.]+))?\)$/u.exec(
      value,
    );
  if (srgb) {
    return [
      Number(srgb[1]) * 255,
      Number(srgb[2]) * 255,
      Number(srgb[3]) * 255,
      srgb[4] === undefined ? 1 : Number(srgb[4]),
    ];
  }
  const rgb = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/u.exec(
    value,
  );
  if (rgb) {
    return [
      Number(rgb[1]),
      Number(rgb[2]),
      Number(rgb[3]),
      rgb[4] === undefined ? 1 : Number(rgb[4]),
    ];
  }
  throw new Error(`Cannot parse color "${value}".`);
}

// The sRGB transfer threshold is 0.04045. WCAG 2.x prints 0.03928, which is a
// known erratum. No 8-bit channel falls between the two values, so ratios
// for computed colors are the same either way.
function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]: Rgba): number {
  return (
    0.2126 * channelLuminance(r) +
    0.7152 * channelLuminance(g) +
    0.0722 * channelLuminance(b)
  );
}

/** A computed color as `rgb(r, g, b)` with rounded channels, whatever syntax the browser used. */
export function toRgbString(value: string): string {
  const [r, g, b] = parseColor(value).map((channel) => Math.round(channel));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Blends a (possibly translucent) color over an opaque surface and returns
 * the result as `rgb(r, g, b)`. Use it for a border color with an alpha
 * channel: `getComputedStyle` reports the un-blended `rgba(...)`.
 */
export function blendOverSurface(color: string, surface: string): string {
  const [fr, fg, fb, alpha] = parseColor(color);
  const [br, bg, bb] = parseColor(surface);
  const blend = (front: number, back: number) =>
    Math.round(alpha * front + (1 - alpha) * back);
  return `rgb(${blend(fr, br)}, ${blend(fg, bg)}, ${blend(fb, bb)})`;
}

/**
 * WCAG contrast ratio of a (possibly translucent) foreground on an opaque
 * background. `opacity` is the element's own `opacity`, which fades the
 * foreground further. The background's alpha channel is ignored.
 */
export function contrastRatio(
  foreground: string,
  background: string,
  opacity = 1,
): number {
  const back = parseColor(background);
  const [r, g, b, alpha] = parseColor(foreground);
  const a = alpha * opacity;
  const blended: Rgba = [
    r * a + back[0] * (1 - a),
    g * a + back[1] * (1 - a),
    b * a + back[2] * (1 - a),
    1,
  ];
  const [first, second] = [luminance(blended), luminance(back)];
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}
