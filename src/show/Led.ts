import * as THREE from 'three';

/** Poster face used by everything loud: banners, LED walls and the score card. */
export const POSTER = '"Smiley","PingFang SC","Microsoft YaHei",sans-serif';

const W = 176, H = 40, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
const tex = new THREE.CanvasTexture(cv); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
/** uLed: amount, pattern 0-4 (rings, tiles, equaliser, spiral, words), width and height of the words in metres. */
export const LED = { tLed: { value: tex as THREE.Texture }, uLed: { value: new THREE.Vector4(0, 0, 176, 48) } };
let last = '';
/** One bulb per pixel: words written across the frozen lake and the front of the booth. */
export function ledText(s: string) {
  if (s === last) return; last = s; const g = cv.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let z = 40; do { g.font = `${z}px ${POSTER}`; z -= 1; } while (z > 9 && g.measureText(s).width > W - 6); g.fillText(s, W / 2, H / 2 + 1);
  const d = g.getImageData(0, 0, W, H); for (let i = 0; i < d.data.length; i += 4) { const v = d.data[i] > 105 ? 255 : 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; } g.putImageData(d, 0, 0); tex.needsUpdate = true;
}
