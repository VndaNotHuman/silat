import { ARENA_LEFT, ARENA_RIGHT, GROUND_Y, WORLD_HEIGHT, WORLD_WIDTH } from './types';

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

const MOTES: DustMote[] = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 197) % WORLD_WIDTH,
  y: 90 + ((i * 89) % (GROUND_Y - 120)),
  r: 1.5 + (i % 3) * 1.1,
  vx: -14 - (i % 5) * 4,
  vy: 8 + (i % 4) * 3,
  alpha: 0.25 + (i % 4) * 0.14,
  phase: i * 0.9,
}));

export function renderArena(
  ctx: CanvasRenderingContext2D,
  time: number,
  cameraX: number
): void {
  const parallax = cameraX * 0.18;

  // 1. Golden-hour sunset sky gradient (high luminance behind dark-accent fighters)
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#2a2234');
  sky.addColorStop(0.28, '#5a394b');
  sky.addColorStop(0.56, '#c77252');
  sky.addColorStop(0.82, '#f1b278');
  sky.addColorStop(1, '#fbe1b5');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y + 4);

  // 2. Setting sun disk with crisp layered halo
  const sunX = WORLD_WIDTH * 0.5 - parallax * 0.35;
  const sunY = 305;

  const haloOuter = ctx.createRadialGradient(sunX, sunY, 40, sunX, sunY, 280);
  haloOuter.addColorStop(0, 'rgba(255, 236, 190, 0.55)');
  haloOuter.addColorStop(0.5, 'rgba(255, 196, 130, 0.18)');
  haloOuter.addColorStop(1, 'rgba(255, 160, 100, 0)');
  ctx.fillStyle = haloOuter;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 280, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff1cf';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 84, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal cloud bands slicing sun
  ctx.fillStyle = 'rgba(241, 178, 120, 0.42)';
  ctx.fillRect(sunX - 180 + Math.sin(time * 0.12) * 18, sunY + 28, 360, 12);
  ctx.fillRect(sunX - 120 - Math.sin(time * 0.15) * 14, sunY - 12, 240, 8);

  // 3. Soft drifting twilight clouds
  drawCloud(ctx, 210 - parallax * 0.2 + Math.sin(time * 0.06) * 24, 155, 130, 22, 'rgba(255,214,176,0.28)');
  drawCloud(ctx, 970 - parallax * 0.25 - Math.sin(time * 0.05) * 28, 130, 155, 24, 'rgba(255,214,176,0.24)');
  drawCloud(ctx, 640 - parallax * 0.15 + Math.cos(time * 0.04) * 20, 195, 110, 16, 'rgba(255,228,196,0.22)');

  // 4. Distant mountain ridge (atmospheric haze)
  ctx.fillStyle = '#9f6156';
  ctx.beginPath();
  ctx.moveTo(-80, GROUND_Y);
  ctx.lineTo(-80, 395);
  ctx.lineTo(140 - parallax * 0.35, 320);
  ctx.lineTo(310 - parallax * 0.35, 385);
  ctx.lineTo(485 - parallax * 0.35, 305);
  ctx.lineTo(680 - parallax * 0.35, 370);
  ctx.lineTo(860 - parallax * 0.35, 290);
  ctx.lineTo(1060 - parallax * 0.35, 355);
  ctx.lineTo(1230 - parallax * 0.35, 310);
  ctx.lineTo(WORLD_WIDTH + 80, 390);
  ctx.lineTo(WORLD_WIDTH + 80, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // 5. Closer ridge + distant pagoda & torii skyline silhouettes
  ctx.fillStyle = '#6c3e45';
  ctx.beginPath();
  ctx.moveTo(-80, GROUND_Y);
  ctx.lineTo(-80, 440);
  ctx.lineTo(180 - parallax * 0.6, 395);
  ctx.lineTo(420 - parallax * 0.6, 435);
  ctx.lineTo(660 - parallax * 0.6, 412);
  ctx.lineTo(940 - parallax * 0.6, 442);
  ctx.lineTo(1160 - parallax * 0.6, 388);
  ctx.lineTo(WORLD_WIDTH + 80, 430);
  ctx.lineTo(WORLD_WIDTH + 80, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Pagoda silhouette on right hill
  drawPagoda(ctx, 1088 - parallax * 0.6, 408);
  // Smaller pavilion on left hill
  drawPagoda(ctx, 196 - parallax * 0.6, 416, 0.72);

  // Warm atmospheric mist sitting at deck horizon
  const mist = ctx.createLinearGradient(0, 400, 0, GROUND_Y);
  mist.addColorStop(0, 'rgba(251, 214, 168, 0)');
  mist.addColorStop(1, 'rgba(251, 224, 178, 0.35)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 400, WORLD_WIDTH, GROUND_Y - 400);

  // 6. Swaying crimson dojo banners at arena flanks
  drawBanner(ctx, ARENA_LEFT - 26, GROUND_Y - 196, '#8f2931', time, 0);
  drawBanner(ctx, ARENA_RIGHT + 26, GROUND_Y - 196, '#27467a', time, 1.4);

  // 7. Rooftop balustrade (stone railing behind fighting deck)
  const railY = GROUND_Y - 42;
  ctx.fillStyle = '#3d2d34';
  ctx.fillRect(0, railY - 10, WORLD_WIDTH, 11);
  ctx.fillStyle = '#5a4347';
  ctx.fillRect(0, railY - 10, WORLD_WIDTH, 3);

  // Balustrade posts
  for (let x = 28; x < WORLD_WIDTH; x += 96) {
    ctx.fillStyle = '#35262d';
    ctx.fillRect(x - 6, railY - 2, 12, 46);
    ctx.fillStyle = '#4e3940';
    ctx.fillRect(x - 6, railY - 2, 4, 46);
  }

  // Hanging paper lanterns on main pillars
  drawLantern(ctx, ARENA_LEFT + 60, railY + 2, time, 0);
  drawLantern(ctx, ARENA_RIGHT - 60, railY + 2, time, 2.2);

  // 8. Corner wooden pillars
  drawPillar(ctx, ARENA_LEFT - 42, GROUND_Y);
  drawPillar(ctx, ARENA_RIGHT + 42, GROUND_Y);

  // 9. Fighting Deck (warm pale sandstone/timber so dark fighters pop crisply)
  const deckGrad = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_HEIGHT);
  deckGrad.addColorStop(0, '#e9d3b0');
  deckGrad.addColorStop(0.24, '#cfb189');
  deckGrad.addColorStop(0.62, '#9a7658');
  deckGrad.addColorStop(1, '#3b2826');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);

  // Crisp horizon floor edge line
  ctx.fillStyle = '#fff0d1';
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 3);
  ctx.fillStyle = '#543931';
  ctx.fillRect(0, GROUND_Y + 3, WORLD_WIDTH, 2);

  // Perspective plank lines across the deck
  ctx.strokeStyle = 'rgba(72, 44, 34, 0.24)';
  ctx.lineWidth = 2;
  for (let i = -8; i <= 8; i++) {
    const topX = WORLD_WIDTH * 0.5 + i * 74;
    const botX = WORLD_WIDTH * 0.5 + i * 116;
    ctx.beginPath();
    ctx.moveTo(topX, GROUND_Y + 5);
    ctx.lineTo(botX, WORLD_HEIGHT);
    ctx.stroke();
  }

  // Subtle horizontal stone seam bands
  ctx.strokeStyle = 'rgba(72, 44, 34, 0.16)';
  ctx.lineWidth = 2;
  [GROUND_Y + 34, GROUND_Y + 76, GROUND_Y + 122].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_WIDTH, y);
    ctx.stroke();
  });

  // Painted center dojo circle & boundary markings on deck
  ctx.strokeStyle = 'rgba(130, 56, 46, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(WORLD_WIDTH * 0.5, GROUND_Y + 14, 130, 14, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Boundary strips showing exact fight limits
  ctx.fillStyle = 'rgba(120, 42, 38, 0.42)';
  ctx.fillRect(ARENA_LEFT - 12, GROUND_Y + 2, 10, 44);
  ctx.fillRect(ARENA_RIGHT + 2, GROUND_Y + 2, 10, 44);

  // 10. Foreground stone rim shadow at bottom edge
  const botShadow = ctx.createLinearGradient(0, WORLD_HEIGHT - 68, 0, WORLD_HEIGHT);
  botShadow.addColorStop(0, 'rgba(24, 16, 18, 0)');
  botShadow.addColorStop(1, 'rgba(20, 13, 16, 0.72)');
  ctx.fillStyle = botShadow;
  ctx.fillRect(0, WORLD_HEIGHT - 68, WORLD_WIDTH, 68);

  // 11. Drifting golden dust motes / sunset embers
  for (let i = 0; i < MOTES.length; i++) {
    const m = MOTES[i];
    const px = ((m.x + time * m.vx) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH;
    const py = ((m.y + time * m.vy + Math.sin(time * 1.1 + m.phase) * 14) % (GROUND_Y - 20)) + 20;
    ctx.fillStyle = `rgba(255, 224, 162, ${m.alpha})`;
    ctx.beginPath();
    ctx.arc(px, py, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.roundRect(x - w * 0.25, y - h * 0.9, w * 0.48, h, h / 2);
  ctx.fill();
}

function drawPagoda(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#4b2a34';

  const tiers = [
    { w: 72, y: -18, h: 18 },
    { w: 56, y: -44, h: 20 },
    { w: 40, y: -68, h: 18 },
  ];

  tiers.forEach((t) => {
    ctx.fillRect(-t.w * 0.36, t.y, t.w * 0.72, t.h);
    // Curved eaves roof
    ctx.beginPath();
    ctx.moveTo(-t.w * 0.64, t.y + 4);
    ctx.lineTo(0, t.y - 12);
    ctx.lineTo(t.w * 0.64, t.y + 4);
    ctx.lineTo(t.w * 0.48, t.y + 9);
    ctx.lineTo(-t.w * 0.48, t.y + 9);
    ctx.closePath();
    ctx.fill();
  });

  // Spire
  ctx.fillRect(-2, -96, 4, 24);
  ctx.restore();
}

function drawBanner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  time: number,
  phase: number
): void {
  const sway = Math.sin(time * 2.2 + phase) * 8;
  ctx.save();
  ctx.strokeStyle = '#382529';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, GROUND_Y);
  ctx.lineTo(x, y - 16);
  ctx.lineTo(x + (x < WORLD_WIDTH / 2 ? 42 : -42), y - 16);
  ctx.stroke();

  const bx = x + (x < WORLD_WIDTH / 2 ? 22 : -22);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(bx - 13, y - 14);
  ctx.lineTo(bx + 13, y - 14);
  ctx.quadraticCurveTo(bx + 13 + sway * 0.5, y + 40, bx + 12 + sway, y + 96);
  ctx.lineTo(bx + sway, y + 78);
  ctx.lineTo(bx - 12 + sway, y + 96);
  ctx.quadraticCurveTo(bx - 13 + sway * 0.5, y + 40, bx - 13, y - 14);
  ctx.closePath();
  ctx.fill();

  // Subtle gold trim
  ctx.fillStyle = 'rgba(244, 206, 128, 0.7)';
  ctx.fillRect(bx - 11, y - 8, 22, 3);
  ctx.restore();
}

function drawLantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  phase: number
): void {
  const pulse = 0.85 + Math.sin(time * 3.1 + phase) * 0.12;
  const glow = ctx.createRadialGradient(x, y + 18, 4, x, y + 18, 56);
  glow.addColorStop(0, `rgba(255, 196, 98, ${0.42 * pulse})`);
  glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y + 18, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#312026';
  ctx.fillRect(x - 1, y - 12, 2, 18);
  ctx.fillStyle = '#ffd080';
  ctx.beginPath();
  ctx.ellipse(x, y + 18, 9, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9852';
  ctx.fillRect(x - 8, y + 12, 16, 2);
  ctx.fillRect(x - 8, y + 22, 16, 2);
  ctx.fillStyle = '#2d1c22';
  ctx.fillRect(x - 6, y + 4, 12, 3);
  ctx.fillRect(x - 6, y + 29, 12, 3);
}

function drawPillar(ctx: CanvasRenderingContext2D, x: number, groundY: number): void {
  ctx.fillStyle = '#322026';
  ctx.fillRect(x - 12, groundY - 220, 24, 224);
  ctx.fillStyle = '#4c3138';
  ctx.fillRect(x - 12, groundY - 220, 8, 224);
  ctx.fillStyle = '#24171c';
  ctx.fillRect(x - 18, groundY - 228, 36, 12);
  ctx.fillRect(x - 16, groundY - 12, 32, 16);
}
