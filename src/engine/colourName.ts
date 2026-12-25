import { Vec3 } from './colorspace';
import { getInterferenceOrder } from './order';

export const ORDER_WORDS = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];
/**
 * Plain-language name for an interference colour, derived from the colour actually computed
 * (so it always agrees with the chart on screen) plus the interference order.
 */
export function colourName(rgb: Vec3, gammaNm: number): string {
  const [r, g, b] = rgb.map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const L = (max + min) / 2;
  const chroma = max - min;
  const n = getInterferenceOrder(gammaNm).number;
  const order = n > 5 ? 'High-order' : `${ORDER_WORDS[n - 1]}-order`;
  if (max < 0.1) return 'Black (extinction)';
  let hue: string;
  if (chroma < 0.1) hue = L > 0.85 ? 'white' : L > 0.6 ? 'pale grey' : 'grey';
  else {
    let h = 0;
    if (max === r) h = ((g - b) / chroma) % 6;
    else if (max === g) h = (b - r) / chroma + 2;
    else h = (r - g) / chroma + 4;
    h = (h * 60 + 360) % 360;
    if (h < 12 || h >= 345) hue = L > 0.62 ? 'pink' : 'red';
    else if (h < 40) hue = 'orange';
    else if (h < 66) hue = 'yellow';
    else if (h < 95) hue = 'yellow-green';
    else if (h < 160) hue = 'green';
    else if (h < 195) hue = 'turquoise';
    else if (h < 250) hue = 'blue';
    else if (h < 285) hue = 'violet';
    else if (h < 320) hue = 'purple';
    else hue = 'pink';
    if (L > 0.82) hue = 'pale ' + hue;
    else if (chroma < 0.22) hue = 'greyish ' + hue;
  }
  return `${order} ${hue}`;
}
