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
