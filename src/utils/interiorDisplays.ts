import * as THREE from 'three';

function createScreenCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return [c, ctx];
}

function finalizeScreenTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createDisplayCardTexture(opts: {
  eyebrow: string;
  title: string;
  lines: string[];
  accentHex?: string;
}): THREE.CanvasTexture {
  const [c, ctx] = createScreenCanvas(512, 320);
  const accent = opts.accentHex ?? '#7dd3fc';

  // Deep architectural glass background
  const g = ctx.createLinearGradient(0, 0, 512, 320);
  g.addColorStop(0, '#0c1524');
  g.addColorStop(1, '#152236');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 320);

  // Clean hairline architectural border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 488, 296);

  // Accent top bar
  ctx.fillStyle = accent;
  ctx.fillRect(28, 30, 54, 4);

  // Eyebrow label
  ctx.fillStyle = accent;
  ctx.font = 'bold 16px Inter, system-ui, sans-serif';
  ctx.fillText(opts.eyebrow.toUpperCase(), 28, 60);

  // Title
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px Inter, system-ui, sans-serif';
  ctx.fillText(opts.title, 28, 108);

  // Divider
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.fillRect(28, 126, 456, 2);

  // Content bullets / metrics
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '20px Inter, system-ui, sans-serif';
  opts.lines.slice(0, 5).forEach((line, i) => {
    ctx.fillStyle = accent;
    ctx.fillRect(28, 156 + i * 32 - 8, 6, 6);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(line, 46, 160 + i * 32);
  });

  // Subtle decorative chart line at bottom right for dashboard authenticity
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(320, 272);
  ctx.lineTo(355, 252);
  ctx.lineTo(395, 262);
  ctx.lineTo(435, 226);
  ctx.lineTo(476, 214);
  ctx.stroke();
  ctx.globalAlpha = 1;

  return finalizeScreenTexture(c);
}

export function createProjectPlaqueTexture(
  index: number,
  name: string,
  category: string
): THREE.CanvasTexture {
  const [c, ctx] = createScreenCanvas(384, 160);
  const g = ctx.createLinearGradient(0, 0, 384, 160);
  g.addColorStop(0, '#0d1624');
  g.addColorStop(1, '#18263b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 384, 160);

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 368, 144);

  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(22, 24, 38, 4);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 14px Inter, system-ui, sans-serif';
  ctx.fillText(`BAY ${String(index + 1).padStart(2, '0')} · ${category.toUpperCase()}`, 22, 52);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px Inter, system-ui, sans-serif';
  ctx.fillText(name.slice(0, 24), 22, 92);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '14px Inter, system-ui, sans-serif';
  ctx.fillText('CLICK TO INSPECT & EXPLODE 3D', 22, 128);

  return finalizeScreenTexture(c);
}

export function createIdentityWallTexture(name: string, role: string, location: string): THREE.CanvasTexture {
  const [c, ctx] = createScreenCanvas(768, 384);
  const g = ctx.createLinearGradient(0, 0, 768, 384);
  g.addColorStop(0, '#0f1726');
  g.addColorStop(1, '#1a283d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 768, 384);

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 732, 348);

  // Geometric V-with-arrow monogram accent (no middle crossbar!)
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(105, 192, 52, 0.7, Math.PI * 2 + 0.12);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(76, 156);
  ctx.lineTo(105, 232);
  ctx.lineTo(142, 138);
  ctx.stroke();
  // Integrated arrowhead tip
  ctx.beginPath();
  ctx.moveTo(126, 145);
  ctx.lineTo(145, 132);
  ctx.lineTo(149, 154);
  ctx.stroke();

  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 18px Inter, system-ui, sans-serif';
  ctx.fillText('WORLDPORT · PORTFOLIO HEADQUARTERS', 190, 128);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px Inter, system-ui, sans-serif';
  ctx.fillText(name, 190, 192);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '24px Inter, system-ui, sans-serif';
  ctx.fillText(role.slice(0, 44), 190, 238);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '18px Inter, system-ui, sans-serif';
  ctx.fillText(location, 190, 280);

  return finalizeScreenTexture(c);
}
