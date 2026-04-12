import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const TAU = Math.PI * 2;
const COLUMN_WIDTH = 8;
const ANSI = [
  '#000000',
  '#0000aa',
  '#00aa00',
  '#00aaaa',
  '#aa0000',
  '#aa00aa',
  '#aa5500',
  '#aaaaaa',
  '#555555',
  '#5555ff',
  '#55ff55',
  '#55ffff',
  '#ff5555',
  '#ff55ff',
  '#ffff55',
  '#ffffff'
];
const BBS = '█▓▒░■□▣▤▥▦▧▨▩▪▫▬▭▮▯▲△▴▵▶▷▸▹►▻▼▽▾▿◀◁◂◃◄◅◆◇◈◉◊●◐◑◒◓◔◕◖◗◘◙◚◛◜◝◞◟◠◡◢◣◤◥◦◧◨◩◪◫◬◭◮◯◰◱◲◳◴◵◶◷◸◹◺◻◼◽◾✦✧✩✪✫✬✭✮✯✰';
const ASCII = ' .,:;i1tfLCG08@';
const PHASES = [
  'CONNECTING TO FIDO-NET...',
  'NEGOTIATING 33.6K HANDSHAKE...',
  'DOWNLOADING ANSI.ART...',
  'RECEIVING PACKETS...',
  'BBS ONLINE! WELCOME, SYSOP.'
];
const SCROLLER_TEXT =
  '> WELCOME TO BBS GLITCH // ANSI AUDIO TERMINAL // DREAM IT, PIXEL IT // BEATBOX ONLINE ';

interface BarColumn {
  x: number;
  height: number;
  target: number;
  color: string;
  char: string;
}

interface Star {
  x: number;
  y: number;
  speed: number;
  color: string;
}

interface Particle {
  x: number;
  y: number;
  vy: number;
  life: number;
  char: string;
  color: string;
}

class BbsGlitchVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;
  private timeAccumulator = 0;
  private scrollX = SCENE_WIDTH;
  private phaseTimer = 0;
  private phaseIndex = 0;
  private readonly bars: BarColumn[] = [];
  private readonly stars = Array.from({ length: 160 }, () => createStar());
  private readonly particles: Particle[] = [];
  private readonly sceneCanvas: HTMLCanvasElement = document.createElement('canvas');
  private readonly sceneCtx = this.sceneCanvas.getContext('2d');

  public constructor(private readonly canvas: HTMLCanvasElement) {
    this.sceneCanvas.width = SCENE_WIDTH;
    this.sceneCanvas.height = SCENE_HEIGHT;
    this.layoutBars();
  }

  public resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
  }

  public render(frame: VisualizerFrame): void {
    const { ctx, frequencyData, time, isPlaying } = frame;
    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;
    const dt = Math.min(0.04, Math.max(0.001, time * 0.001 - this.timeAccumulator || 0.016));

    this.timeAccumulator = time * 0.001;
    this.phaseTimer += dt;
    if (this.phaseTimer > 1.8) {
      this.phaseTimer = 0;
      this.phaseIndex = (this.phaseIndex + 1) % PHASES.length;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = false;

    if (!this.sceneCtx) {
      return;
    }

    drawTerminalScene(this.sceneCtx, frequencyData, time, dt, isPlaying, this.bars, this.stars, this.particles);
    this.scrollX = drawScroller(this.sceneCtx, this.scrollX, dt);
    drawFrame(this.sceneCtx, time, this.phaseIndex, frequencyData);

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);
    ctx.drawImage(this.sceneCanvas, 0, 0);
    applyGlitch(ctx, this.sceneCanvas, frequencyData, time);
    drawScanlines(ctx);
    ctx.restore();
  }

  public dispose(): void {
    this.bars.length = 0;
    this.particles.length = 0;
  }

  private layoutBars(): void {
    this.bars.length = 0;
    const count = Math.floor(SCENE_WIDTH / COLUMN_WIDTH);
    for (let index = 0; index < count; index += 1) {
      this.bars.push({
        x: index * COLUMN_WIDTH,
        height: 0,
        target: 0,
        color: ANSI[index % ANSI.length] ?? '#00ff00',
        char: pick(BBS)
      });
    }
  }
}

function drawTerminalScene(
  ctx: CanvasRenderingContext2D,
  frequencyData: Uint8Array,
  time: number,
  dt: number,
  isPlaying: boolean,
  bars: BarColumn[],
  stars: Star[],
  particles: Particle[]
): void {
  const bass = average(frequencyData.subarray(0, Math.min(18, frequencyData.length))) / 255;
  const mids = average(frequencyData.subarray(18, Math.min(80, frequencyData.length))) / 255;
  const highs = average(frequencyData.subarray(80, frequencyData.length)) / 255;

  ctx.clearRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const background = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.45,
    0,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.6
  );
  background.addColorStop(0, '#041105');
  background.addColorStop(1, '#000000');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  drawGrid(ctx, bass);
  drawStars(ctx, stars, dt);

  if (frequencyData.length > 0 && isPlaying) {
    renderBars(ctx, bars, frequencyData, bass);
    emitParticles(particles, highs);
  } else {
    renderIdleSplash(ctx, time);
    renderBars(ctx, bars, frequencyData, 0.16);
  }

  renderParticles(ctx, particles, dt);
  drawChrome(ctx, bass, mids, highs);
}

function drawGrid(ctx: CanvasRenderingContext2D, bass: number): void {
  ctx.save();
  ctx.globalAlpha = 0.18 + bass * 0.18;
  ctx.strokeStyle = '#0c5d26';
  ctx.lineWidth = 1;
  for (let x = 0; x < SCENE_WIDTH; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, SCENE_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y < SCENE_HEIGHT; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(SCENE_WIDTH, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStars(ctx: CanvasRenderingContext2D, stars: Star[], dt: number): void {
  ctx.save();
  for (const star of stars) {
    star.x -= star.speed * 65 * dt;
    if (star.x < -4) {
      star.x = SCENE_WIDTH + Math.random() * 80;
      star.y = Math.random() * SCENE_HEIGHT;
      star.speed = 0.2 + Math.random() * 1.2;
      star.color = ANSI[Math.floor(Math.random() * ANSI.length)] ?? '#55ff55';
    }
    ctx.globalAlpha = 0.35 + star.speed * 0.28;
    ctx.fillStyle = star.color;
    ctx.fillRect(star.x, star.y, 1 + star.speed * 2, 1 + star.speed);
  }
  ctx.restore();
}

function renderBars(
  ctx: CanvasRenderingContext2D,
  bars: BarColumn[],
  frequencyData: Uint8Array,
  bass: number
): void {
  const baseY = SCENE_HEIGHT - 52;
  const glyphHeight = 16;
  const sampleCount = Math.max(1, frequencyData.length);

  ctx.save();
  ctx.font = '16px "Courier New", monospace';

  for (let index = 0; index < bars.length; index += 1) {
    const bar = bars[index];
    const sampleIndex = Math.floor((index / bars.length) * sampleCount);
    const level = (frequencyData[sampleIndex] ?? 0) / 255;
    const idleLevel = 0.12 + Math.sin(index * 0.27 + performance.now() * 0.002) * 0.08;
    bar.target = (frequencyData.length > 0 ? level : idleLevel) * SCENE_HEIGHT * 0.7;
    bar.height += (bar.target - bar.height) * 0.25;

    if (Math.random() > 0.96) {
      bar.char = pick(BBS);
    }

    bar.color = ANSI[(index >> 2) % ANSI.length] ?? '#00ff00';
    ctx.fillStyle = bar.color;
    const glyphs = Math.floor(bar.height / glyphHeight);

    for (let glyphIndex = 0; glyphIndex < glyphs; glyphIndex += 1) {
      ctx.fillText(bar.char, bar.x, baseY - glyphIndex * glyphHeight);
    }
  }

  ctx.strokeStyle = '#0f0';
  ctx.lineWidth = 2 + bass * 8;
  ctx.globalAlpha = 0.6;
  ctx.strokeRect(10, 10, SCENE_WIDTH - 20, SCENE_HEIGHT - 20);
  ctx.restore();
}

function emitParticles(particles: Particle[], highs: number): void {
  const spawnCount = Math.floor(2 + highs * 10);
  for (let index = 0; index < spawnCount; index += 1) {
    if (Math.random() > 0.82) {
      particles.push({
        x: Math.random() * SCENE_WIDTH,
        y: Math.random() * SCENE_HEIGHT,
        vy: -30 - Math.random() * 50,
        life: 0.35 + Math.random() * 0.45,
        char: pick(ASCII),
        color: ANSI[Math.floor(Math.random() * ANSI.length)] ?? '#00ff00'
      });
    }
  }

  while (particles.length > 180) {
    particles.shift();
  }
}

function renderParticles(ctx: CanvasRenderingContext2D, particles: Particle[], dt: number): void {
  ctx.save();
  ctx.font = '12px "Courier New", monospace';

  for (let index = particles.length - 1; index >= 0; index -= 1) {
    const particle = particles[index];
    particle.y += particle.vy * dt;
    particle.life -= dt * 0.8;

    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillStyle = particle.color;
    ctx.fillText(particle.char, particle.x, particle.y);

    if (particle.life <= 0) {
      particles.splice(index, 1);
    }
  }

  ctx.restore();
}

function drawChrome(
  ctx: CanvasRenderingContext2D,
  bass: number,
  mids: number,
  highs: number
): void {
  ctx.save();
  ctx.font = '14px "Courier New", monospace';
  ctx.fillStyle = '#8cffb4';
  ctx.fillText(`GAIN ${Math.round((0.8 + bass * 2.2) * 100).toString().padStart(3, '0')}%`, 18, 34);
  ctx.fillText(`FPS CRT`, SCENE_WIDTH - 90, 34);
  ctx.fillText(`LOW ${formatPercent(bass)}`, 18, SCENE_HEIGHT - 20);
  ctx.fillText(`MID ${formatPercent(mids)}`, 160, SCENE_HEIGHT - 20);
  ctx.fillText(`HI ${formatPercent(highs)}`, 302, SCENE_HEIGHT - 20);
  ctx.restore();
}

function renderIdleSplash(ctx: CanvasRenderingContext2D, time: number): void {
  const pulse = 0.5 + Math.sin(time * 0.006) * 0.5;

  ctx.save();
  ctx.font = '700 40px "Courier New", monospace';
  ctx.fillStyle = '#19ff6f';
  ctx.globalAlpha = 0.55 + pulse * 0.3;
  ctx.shadowColor = '#19ff6f';
  ctx.shadowBlur = 14 + pulse * 18;
  const label = 'PRESS PLAY';
  const width = ctx.measureText(label).width;
  ctx.fillText(label, (SCENE_WIDTH - width) * 0.5, SCENE_HEIGHT * 0.5);
  ctx.restore();
}

function drawScroller(ctx: CanvasRenderingContext2D, scrollX: number, dt: number): number {
  ctx.save();
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.fillStyle = '#0f0';
  ctx.shadowColor = '#0f0';
  ctx.shadowBlur = 10;
  scrollX -= 120 * dt;
  const measured = ctx.measureText(SCROLLER_TEXT).width;
  if (scrollX < -measured - 40) {
    scrollX = SCENE_WIDTH + 40;
  }
  ctx.fillText(SCROLLER_TEXT, scrollX, SCENE_HEIGHT - 10);
  ctx.restore();
  return scrollX;
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  time: number,
  phaseIndex: number,
  frequencyData: Uint8Array
): void {
  const energy = average(frequencyData) / 255;

  ctx.save();
  ctx.font = '14px "Courier New", monospace';
  ctx.fillStyle = '#7dfca5';
  ctx.fillText(PHASES[phaseIndex] ?? PHASES[0], 18, SCENE_HEIGHT - 42);

  ctx.globalAlpha = 0.12 + energy * 0.2;
  ctx.fillStyle = '#00ff00';
  const sweepY = (Math.sin(time * 0.0016) * 0.5 + 0.5) * SCENE_HEIGHT;
  ctx.fillRect(0, sweepY, SCENE_WIDTH, 4);
  ctx.restore();
}

function applyGlitch(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  frequencyData: Uint8Array,
  time: number
): void {
  const energy = average(frequencyData) / 255;
  const slices = Math.floor(2 + energy * 8);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let index = 0; index < slices; index += 1) {
    const sliceY = Math.floor(Math.random() * SCENE_HEIGHT);
    const sliceHeight = 6 + Math.floor(Math.random() * 20);
    const offset = Math.floor((-18 + Math.random() * 36) * (0.5 + energy));
    ctx.globalAlpha = 0.08 + energy * 0.18;
    ctx.drawImage(
      source,
      0,
      sliceY,
      SCENE_WIDTH,
      sliceHeight,
      offset,
      sliceY,
      SCENE_WIDTH,
      sliceHeight
    );
  }

  ctx.globalAlpha = 0.05 + energy * 0.06;
  ctx.fillStyle = `hsl(${120 + Math.sin(time * 0.003) * 20}, 100%, 50%)`;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  ctx.restore();
}

function drawScanlines(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#00ff00';
  for (let y = 0; y < SCENE_HEIGHT; y += 4) {
    ctx.fillRect(0, y, SCENE_WIDTH, 1);
  }

  const vignette = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.1,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.7
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.7)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  ctx.restore();
}

function average(data: Uint8Array): number {
  if (data.length === 0) {
    return 0;
  }

  let sum = 0;
  for (const value of data) {
    sum += value;
  }
  return sum / data.length;
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)
    .toString()
    .padStart(3, '0')}%`;
}

function createStar(): Star {
  return {
    x: Math.random() * SCENE_WIDTH,
    y: Math.random() * SCENE_HEIGHT,
    speed: 0.2 + Math.random() * 1.2,
    color: ANSI[Math.floor(Math.random() * ANSI.length)] ?? '#55ff55'
  };
}

function pick(source: string): string {
  return source[Math.floor(Math.random() * source.length)] ?? '#';
}

export const bbsGlitchVisualizer: VisualizerModule = {
  id: 'bbs-glitch',
  name: 'BBS Glitch',
  tags: ['retro', 'ansi', 'glitch', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new BbsGlitchVisualizer(canvas)
};
