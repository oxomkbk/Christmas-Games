/** The stage: usually the whole window, or a 9:16 column when filming upright on a wide screen. */
export const VP = { x: 0, y: 0, w: innerWidth, h: innerHeight, tall: false };
export function layoutStage() {
  const W = innerWidth, H = innerHeight; if (VP.tall && W / H > 0.62) { VP.h = H; VP.w = 2 * Math.round((H * 9) / 32); // video encoders want even sizes
    VP.x = Math.round((W - VP.w) / 2); VP.y = 0; } else { VP.x = VP.y = 0; VP.w = W; VP.h = H; }
  const s = document.documentElement.style; s.setProperty('--sx', VP.x + 'px'); s.setProperty('--sw', VP.w + 'px'); document.body.classList.toggle('tall', VP.w < W); document.body.classList.toggle('narrow', VP.w < 560);
}
