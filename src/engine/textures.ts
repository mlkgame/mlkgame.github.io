import { Texture } from 'pixi.js';

function draw(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d')!);
  return Texture.from(canvas);
}

/** Soft round spot: light, fog, dust and sparks. White, so it can be tinted. */
export const softSpot = () =>
  draw(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });

export const verticalFade = (top: string, bottom: string) =>
  draw(4, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    c.fillStyle = g;
    c.fillRect(0, 0, 4, 256);
  });

/** Placeholder maple leaf until the painted ones arrive. */
export const leaf = () =>
  draw(48, 48, (c) => {
    c.translate(24, 26);
    c.fillStyle = '#e0202a';
    c.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI / 2 + (i / 14) * Math.PI * 2;
      const r = i === 7 ? 6 : i % 2 ? 8 : i > 4 && i < 10 ? 14 : 22;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.fill();
    c.strokeStyle = '#7d0f18';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, -12);
    c.lineTo(0, 20);
    c.stroke();
  });

/** Splinters and roof tiles for the collapse. */
export const shard = (color: string) =>
  draw(48, 16, (c) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 3);
    c.lineTo(43, 0);
    c.lineTo(48, 9);
    c.lineTo(5, 16);
    c.fill();
  });

/** Beams of light from one point, fading outwards. White, so it can be tinted. */
export const rays = () =>
  draw(512, 512, (c) => {
    c.translate(256, 256);
    const g = c.createRadialGradient(0, 0, 20, 0, 0, 256);
    g.addColorStop(0, 'rgba(255,255,255,.9)');
    g.addColorStop(0.45, 'rgba(255,255,255,.38)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const half = i % 2 ? 0.07 : 0.12;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 256, a - half, a + half);
      c.fill();
    }
  });

/** A soft vertical band: the glint that runs across shiny things. */
export const sweep = () =>
  draw(64, 4, (c) => {
    const g = c.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, 'rgba(255,250,225,0)');
    g.addColorStop(0.42, 'rgba(255,250,225,.55)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(0.58, 'rgba(255,250,225,.55)');
    g.addColorStop(1, 'rgba(255,250,225,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 4);
  });

/** A four-pointed twinkle. */
export const twinkle = () =>
  draw(64, 64, (c) => {
    c.translate(32, 32);
    c.fillStyle = '#fff';
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 4 : 31;
      c.lineTo(Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r);
    }
    c.fill();
  });

/** A snowflake flying too fast to be round. */
export const streak = () =>
  draw(96, 16, (c) => {
    c.scale(6, 1);
    const g = c.createRadialGradient(8, 8, 0, 8, 8, 8);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 16, 16);
  });

/** Colours one above the other; `stops` go from the top (0) to the bottom (1). */
export const gradient = (stops: [at: number, color: string][]) =>
  draw(4, 2048, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 2048);
    for (const [at, color] of stops) g.addColorStop(at, color);
    c.fillStyle = g;
    c.fillRect(0, 0, 4, 2048);
  });

/** The glow around a picture's outline: gold close to it, amber further out. `rim` is how far it reaches. */
export const aura = (picture: CanvasImageSource, width: number, height: number, rim: number) => {
  const scale = 0.5;
  const w = Math.ceil((width + rim * 2) * scale);
  const h = Math.ceil((height + rim * 2) * scale);
  return draw(w, h, (c) => {
    // Only the shadow falls on the canvas: the picture itself is drawn beside it.
    c.shadowOffsetX = w * 2;
    for (const [color, blur, times] of [['#ff9a1f', rim * 0.9, 3], ['#ffc93a', rim * 0.4, 3], ['#fff0b0', rim * 0.1, 2]] as const) {
      c.shadowColor = color;
      c.shadowBlur = blur * scale;
      for (let i = 0; i < times; i++) c.drawImage(picture, rim * scale - w * 2, rim * scale, width * scale, height * scale);
    }
  });
};
