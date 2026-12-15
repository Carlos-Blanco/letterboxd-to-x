// Tarjeta de valoración: póster de TMDB sobre fondo carbón con el fondo de la
// película difuminado, título y año debajo, estrellas doradas, nota numérica y
// la firma «DIARIO DE CINE». Devuelve un PNG de 1080×1350 (4:5, el formato
// vertical más alto que X muestra sin recortar en el timeline).
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';

const WIDTH = 1080;
const HEIGHT = 1350;
const SERIF = 'Playfair Display';
const SANS = 'Inter';

const fonts = new URL('../assets/fonts/', import.meta.url);
GlobalFonts.registerFromPath(new URL('PlayfairDisplay-Bold.ttf', fonts).pathname, SERIF);
GlobalFonts.registerFromPath(new URL('PlayfairDisplay-Regular.ttf', fonts).pathname, SERIF);
GlobalFonts.registerFromPath(new URL('Inter-SemiBold.ttf', fonts).pathname, SANS);
GlobalFonts.registerFromPath(new URL('Inter-Medium.ttf', fonts).pathname, SANS);

async function fetchImage(url) {
  if (!url) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) return null;
    return await loadImage(Buffer.from(await response.arrayBuffer()));
  } catch {
    return null;
  }
}

// Dibuja la imagen cubriendo el rectángulo, recortando lo que sobre.
function drawCover(ctx, image, x, y, w, h) {
  const scale = Math.max(w / image.width, h / image.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, w, h);
}

function drawBackground(ctx, ambient) {
  ctx.fillStyle = '#121214';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (ambient) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.filter = 'blur(14px)';
    // Un poco más grande que el lienzo para que el desenfoque no deje bordes.
    drawCover(ctx, ambient, -40, -40, WIDTH + 80, HEIGHT + 80);
    ctx.restore();
  }

  // Oscuro arriba y abajo, algo de escena en la franja central.
  const vertical = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  vertical.addColorStop(0, 'rgba(14,14,18,0.92)');
  vertical.addColorStop(0.45, 'rgba(14,14,18,0.55)');
  vertical.addColorStop(0.75, 'rgba(14,14,18,0.45)');
  vertical.addColorStop(1, 'rgba(14,14,18,0.94)');
  ctx.fillStyle = vertical;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT * 0.45, WIDTH * 0.3, WIDTH / 2, HEIGHT * 0.45, WIDTH);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawPoster(ctx, poster, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = '#000';
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  drawCover(ctx, poster, x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
}

// Parte el título en como mucho dos líneas que quepan en `maxWidth`, bajando
// el tamaño de letra si hace falta.
function layoutTitle(ctx, title, maxWidth) {
  for (let size = 92; size >= 44; size -= 4) {
    ctx.font = `700 ${size}px "${SERIF}"`;
    if (ctx.measureText(title).width <= maxWidth) return { size, lines: [title] };
    const words = title.split(/\s+/);
    let best = null;
    for (let i = 1; i < words.length; i += 1) {
      const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
      if (widest <= maxWidth && (!best || widest < best.widest)) best = { lines, widest };
    }
    if (best && size <= 80) return { size, lines: best.lines };
  }
  // Ni a 44 px en dos líneas: recortamos con puntos suspensivos.
  ctx.font = `700 44px "${SERIF}"`;
  let text = title;
  while (text.length > 1 && ctx.measureText(`${text}…`).width > maxWidth) text = text.slice(0, -1);
  return { size: 44, lines: [`${text.trimEnd()}…`] };
}

function starPath(ctx, cx, cy, outer) {
  const inner = outer * 0.48;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 ? inner : outer;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + radius * Math.cos(angle);
    const py = cy + radius * Math.sin(angle);
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

// `fill` entre 0 y 1: la parte izquierda de la estrella va en dorado.
function drawStar(ctx, cx, cy, outer, fill) {
  const gold = ctx.createLinearGradient(0, cy - outer, 0, cy + outer);
  gold.addColorStop(0, '#FFD866');
  gold.addColorStop(1, '#E8A419');

  starPath(ctx, cx, cy, outer);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  if (fill > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - outer, cy - outer, outer * 2 * fill, outer * 2);
    ctx.clip();
    starPath(ctx, cx, cy, outer);
    ctx.shadowColor = 'rgba(255,190,40,0.35)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = gold;
    ctx.fill();
    ctx.restore();
  }
}

function drawRating(ctx, rating, centerY) {
  const outer = 38;
  const gap = 14;
  const starsWidth = 5 * outer * 2 + 4 * gap;
  const score = rating.toLocaleString('es-ES', { maximumFractionDigits: 1 });

  ctx.font = `600 72px "${SANS}"`;
  const scoreWidth = ctx.measureText(score).width;
  ctx.font = `500 42px "${SANS}"`;
  const outOfWidth = ctx.measureText('/5').width;
  const spacing = 44;
  const total = starsWidth + spacing + scoreWidth + 6 + outOfWidth;

  let x = (WIDTH - total) / 2;
  for (let i = 0; i < 5; i += 1) {
    drawStar(ctx, x + outer, centerY, outer, Math.min(1, Math.max(0, rating - i)));
    x += outer * 2 + gap;
  }
  x += spacing - gap;

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 72px "${SANS}"`;
  const baseline = centerY + 26;
  ctx.fillText(score, x, baseline);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `500 42px "${SANS}"`;
  ctx.fillText('/5', x + scoreWidth + 6, baseline);
}

// Rollo de película: aro exterior, eje y cinco perforaciones.
function drawReel(ctx, cx, cy, r) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 5; i += 1) {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    ctx.beginPath();
    ctx.arc(cx + r * 0.55 * Math.cos(angle), cy + r * 0.55 * Math.sin(angle), r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function hairline(ctx, x1, x2, y, alpha = 0.3) {
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
}

function drawSpaced(ctx, text, centerX, y, spacing) {
  const chars = [...text];
  const widths = chars.map((char) => ctx.measureText(char).width);
  let x = centerX - (widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1)) / 2;
  ctx.textAlign = 'left';
  chars.forEach((char, i) => {
    ctx.fillText(char, x, y);
    x += widths[i] + spacing;
  });
}

/**
 * @param {{ title: string, year?: string, rating: number, posterUrl?: string, backdropUrl?: string }} film
 * @returns {Promise<Buffer>} PNG
 */
export async function renderCard({ title, year, rating, posterUrl, backdropUrl }) {
  const [poster, backdrop] = await Promise.all([fetchImage(posterUrl), fetchImage(backdropUrl)]);
  if (!poster) throw new Error('no se pudo descargar el póster');

  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');
  drawBackground(ctx, backdrop ?? poster);

  // Se maqueta de abajo arriba: la firma y la nota tienen sitio fijo y el
  // póster ocupa lo que dejen el título (una o dos líneas) y el año.
  const footerY = HEIGHT - 52;
  const reelY = footerY - 58;
  const ratingY = reelY - 102;
  const yearY = ratingY - 78;
  const titleLayout = layoutTitle(ctx, title, WIDTH - 140);
  const lineHeight = titleLayout.size * 1.12;
  const titleBottom = yearY - 50;
  const titleTop = titleBottom - lineHeight * titleLayout.lines.length;

  const posterTop = 64;
  const posterHeight = titleTop - 36 - posterTop;
  const posterWidth = Math.round(posterHeight * (2 / 3));
  drawPoster(ctx, poster, (WIDTH - posterWidth) / 2, posterTop, posterWidth, posterHeight);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 ${titleLayout.size}px "${SERIF}"`;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 20;
  titleLayout.lines.forEach((line, i) => {
    ctx.fillText(line, WIDTH / 2, titleTop + lineHeight * (i + 1) - titleLayout.size * 0.22);
  });
  ctx.shadowBlur = 0;

  if (year) {
    ctx.font = `400 46px "${SERIF}"`;
    const half = ctx.measureText(year).width / 2 + 28;
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.textAlign = 'center';
    ctx.fillText(year, WIDTH / 2, yearY + 16);
    hairline(ctx, 150, WIDTH / 2 - half, yearY);
    hairline(ctx, WIDTH / 2 + half, WIDTH - 150, yearY);
  }

  drawRating(ctx, rating, ratingY);

  drawReel(ctx, WIDTH / 2, reelY, 24);
  hairline(ctx, 150, WIDTH / 2 - 48, reelY, 0.22);
  hairline(ctx, WIDTH / 2 + 48, WIDTH - 150, reelY, 0.22);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = `500 24px "${SANS}"`;
  drawSpaced(ctx, 'DIARIO DE CINE', WIDTH / 2, footerY, 9);

  return canvas.encode('png');
}
