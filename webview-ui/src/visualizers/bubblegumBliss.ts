import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;

interface Bubble {
  x: number;
  y: number;
  r: number;
  speed: number;
  baseSpeed: number;
  hueShift: number;
  sparkle: number;
  vx: number;
  phase: number;
  impulse: number;
}

interface Sprinkle {
  x: number;
  y: number;
  w: number;
  h: number;
  a: number;
  hue: number;
  speed: number;
}

class BubblegumBlissVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;
  private readonly bubbles: Bubble[] = [];
  private readonly sprinkles = createSprinkles(160);

  private bassSmooth = 0;
  private bassPrev = 0;
  private kick = 0;

  public constructor(private readonly canvas: HTMLCanvasElement) {
    this.setupBubbles(90);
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

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    const analysis = analyzeFrequencyData(
      frequencyData,
      isPlaying,
      this.bassSmooth,
      this.bassPrev,
      this.kick
    );

    this.bassSmooth = analysis.bassSmooth;
    this.bassPrev = analysis.bassPrev;
    this.kick = analysis.kick;

    drawBackdrop(ctx);
    updateAndDrawSprinkles(ctx, this.sprinkles, time);
    drawFooterBar(ctx, analysis.energy);

    const cx = SCENE_WIDTH * 0.5;
    const cy = SCENE_HEIGHT * 0.5;
    const sensitivity = 1;

    const baseR = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.22;
    const grow = Math.floor(80 + 220 * (analysis.bass * sensitivity));
    const ringRadius = baseR + grow * 0.35;

    drawOuterGlow(ctx, cx, cy, ringRadius);
    drawRainbowRing(ctx, cx, cy, ringRadius, analysis.mid, sensitivity);
    drawFrequencySpikes(ctx, cx, cy, ringRadius, frequencyData, sensitivity, time);

    const pulse = (this.bassSmooth * 0.9 + this.kick * 0.7) * sensitivity;
    if (frequencyData.length > 0) {
      drawRainbowCore(ctx, cx, cy, frequencyData, sensitivity, time, pulse);
    }

    this.updateAndDrawBubbles(ctx, analysis.bass, analysis.treble, time);
    drawForegroundShimmer(ctx, cx, cy, ringRadius, analysis.treble, time);

    ctx.restore();
  }

  public dispose(): void {
    this.bubbles.length = 0;
  }

  private setupBubbles(count: number): void {
    this.bubbles.length = 0;
    for (let index = 0; index < count; index += 1) {
      this.bubbles.push(makeBubble(false));
    }
  }

  private updateAndDrawBubbles(
    ctx: CanvasRenderingContext2D,
    bass: number,
    treble: number,
    time: number
  ): void {
    for (const bubble of this.bubbles) {
      bubble.impulse = Math.max(
        bubble.impulse * 0.9,
        this.kick * (0.4 + seededRandom(bubble.phase + time * 0.0001) * 0.6)
      );

      const rise = bubble.baseSpeed + bass * 2.0 + bubble.impulse * 5.0;
      const sway =
        Math.sin(time * 0.0022 + bubble.phase + bubble.y * 0.01) * (0.15 + treble * 0.6) +
        bubble.vx;

      bubble.y -= rise;
      bubble.x += sway;

      if (bubble.x < -bubble.r * 2) {
        bubble.x = SCENE_WIDTH + bubble.r * 2;
      } else if (bubble.x > SCENE_WIDTH + bubble.r * 2) {
        bubble.x = -bubble.r * 2;
      }

      if (bubble.y < -bubble.r * 2) {
        Object.assign(bubble, makeBubble(true));
      }

      const radius = bubble.r * (1 + bass * 0.25 + treble * 0.12);
      const intensity = 0.6 + 0.4 * (bass * 0.7 + treble * 0.3);
      drawBubble(ctx, bubble.x, bubble.y, radius, bubble.sparkle, intensity);
    }
  }
}

function drawBackdrop(ctx: CanvasRenderingContext2D): void {
  const bg = ctx.createLinearGradient(0, 0, 0, SCENE_HEIGHT);
  bg.addColorStop(0, '#0a0a10');
  bg.addColorStop(0.3, '#0f0f18');
  bg.addColorStop(1, '#0b0b12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const glow1 = ctx.createRadialGradient(
    SCENE_WIDTH * 0.2,
    SCENE_HEIGHT * 0.15,
    0,
    SCENE_WIDTH * 0.2,
    SCENE_HEIGHT * 0.15,
    520
  );
  glow1.addColorStop(0, 'rgba(255,105,180,0.12)');
  glow1.addColorStop(1, 'rgba(255,105,180,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const glow2 = ctx.createRadialGradient(
    SCENE_WIDTH * 0.8,
    SCENE_HEIGHT * 0.8,
    0,
    SCENE_WIDTH * 0.8,
    SCENE_HEIGHT * 0.8,
    460
  );
  glow2.addColorStop(0, 'rgba(111,246,255,0.10)');
  glow2.addColorStop(1, 'rgba(111,246,255,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.fillStyle = 'rgba(10,10,16,0.25)';
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function updateAndDrawSprinkles(
  ctx: CanvasRenderingContext2D,
  sprinkles: Sprinkle[],
  time: number
): void {
  for (const sprinkle of sprinkles) {
    sprinkle.y += Math.sin(time * 0.002 + sprinkle.x * 0.005) * 0.2 + sprinkle.speed;

    if (sprinkle.y > SCENE_HEIGHT + 20) {
      sprinkle.y = -20;
      sprinkle.x = Math.random() * SCENE_WIDTH;
    }

    ctx.save();
    ctx.translate(sprinkle.x, sprinkle.y);
    ctx.rotate(sprinkle.a + sprinkle.y * 0.002);
    ctx.fillStyle = `hsla(${sprinkle.hue}, 90%, 70%, 0.55)`;
    ctx.fillRect(-sprinkle.w / 2, -sprinkle.h / 2, sprinkle.w, sprinkle.h);
    ctx.restore();
  }
}

function drawFooterBar(ctx: CanvasRenderingContext2D, energy: number): void {
  const barWidth = SCENE_WIDTH * Math.max(0.08, energy * 1.6);
  const gradient = ctx.createLinearGradient(0, 0, SCENE_WIDTH, 0);
  gradient.addColorStop(0, '#ff2e9f');
  gradient.addColorStop(0.18, '#ff8ad6');
  gradient.addColorStop(0.35, '#ffd2f1');
  gradient.addColorStop(0.52, '#a77bff');
  gradient.addColorStop(0.68, '#6ff6ff');
  gradient.addColorStop(0.84, '#7dffaf');
  gradient.addColorStop(1, '#ffe46b');

  ctx.save();
  ctx.shadowBlur = 22;
  ctx.shadowColor = 'rgba(255,46,159,0.6)';
  ctx.fillStyle = gradient;
  ctx.fillRect(0, SCENE_HEIGHT - 8, barWidth, 8);
  ctx.restore();
}

function drawOuterGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ringRadius: number
): void {
  ctx.beginPath();
  ctx.arc(cx, cy, ringRadius + 26, 0, Math.PI * 2);

  const glow = ctx.createRadialGradient(cx, cy, ringRadius * 0.7, cx, cy, ringRadius + 40);
  glow.addColorStop(0, 'rgba(255,47,160,0)');
  glow.addColorStop(1, 'rgba(255,47,160,0.35)');
  ctx.fillStyle = glow;
  ctx.fill();
}

function drawRainbowRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ringRadius: number,
  mid: number,
  sensitivity: number
): void {
  ctx.lineWidth = Math.max(10, 18 + 28 * (mid * sensitivity));
  ctx.strokeStyle = makeRainbowGradient(ctx, cx, cy);
  ctx.beginPath();
  ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
  ctx.stroke();
}

function drawFrequencySpikes(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ringRadius: number,
  frequencyData: Uint8Array,
  sensitivity: number,
  time: number
): void {
  if (frequencyData.length === 0) {
    return;
  }

  const segments = 160;
  const step = Math.max(1, Math.floor(frequencyData.length / segments));

  for (let index = 0; index < segments; index += 1) {
    const value = (frequencyData[index * step] ?? 0) / 255;
    const angle = (index / segments) * Math.PI * 2 + time * 0.0002;
    const inner = ringRadius - 8 - 24 * (value * sensitivity);
    const outer = ringRadius + 6 + 64 * (value * sensitivity);

    const x1 = cx + Math.cos(angle) * inner;
    const y1 = cy + Math.sin(angle) * inner;
    const x2 = cx + Math.cos(angle) * outer;
    const y2 = cy + Math.sin(angle) * outer;

    ctx.strokeStyle = `hsla(${(index / segments) * 360}, 95%, ${60 + value * 20}%, 0.7)`;
    ctx.lineWidth = 2 + value * 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
}

function drawRainbowCore(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spectrum: Uint8Array,
  sensitivity: number,
  time: number,
  pulse: number
): void {
  const sampleCount = 120;
  const baseRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.1;
  const scale = 90 * sensitivity;

  ctx.save();
  ctx.translate(cx, cy);

  ctx.beginPath();
  for (let index = 0; index < sampleCount; index += 1) {
    const angle = (index / sampleCount) * Math.PI * 2;
    const spectrumIndex = Math.min(
      spectrum.length - 1,
      Math.floor((index / sampleCount) * spectrum.length)
    );
    const value = (spectrum[spectrumIndex] ?? 0) / 255;
    const radius =
      baseRadius + value * scale + Math.sin(time * 0.002 + angle * 6) * 4 + pulse * 30;

    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;

    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();

  const gradient = ctx.createConicGradient(-Math.PI / 2, 0, 0);
  gradient.addColorStop(0, '#ff2e9f');
  gradient.addColorStop(0.16, '#ff8ad6');
  gradient.addColorStop(0.28, '#ffd2f1');
  gradient.addColorStop(0.4, '#a77bff');
  gradient.addColorStop(0.55, '#6ff6ff');
  gradient.addColorStop(0.72, '#7dffaf');
  gradient.addColorStop(0.86, '#ffe46b');
  gradient.addColorStop(1, '#ff2e9f');

  ctx.fillStyle = gradient;
  ctx.shadowColor = 'rgba(255, 95, 183, 0.7)';
  ctx.shadowBlur = 22 + pulse * 40;
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.stroke();

  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(255,255,255,${0.04 + pulse * 0.06})`;
  ctx.beginPath();
  ctx.arc(0, 0, baseRadius * 0.55 + pulse * 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  ctx.restore();
}

function drawBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  sparkle: number,
  intensity = 1
): void {
  const clamped = clamp(intensity, 0, 1);
  const gradient = ctx.createRadialGradient(x, y, radius * 0.1, x, y, radius);
  gradient.addColorStop(0, `rgba(255,255,255,${0.65 * sparkle * clamped})`);
  gradient.addColorStop(0.2, `rgba(255,182,232,${0.45 * sparkle * clamped})`);
  gradient.addColorStop(1, `rgba(111,246,255,${0.12 * clamped})`);

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x - radius * 0.25, y - radius * 0.35, radius * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(255,255,255,${0.25 * clamped})`;
  ctx.fill();

  ctx.lineWidth = 1.2;
  ctx.strokeStyle = `rgba(255,255,255,${0.25 * clamped})`;
  ctx.stroke();
}

function drawForegroundShimmer(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ringRadius: number,
  treble: number,
  time: number
): void {
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(255,255,255,${0.06 + treble * 0.1})`;
  ctx.beginPath();
  ctx.arc(cx, cy, ringRadius + 60 + Math.sin(time * 0.002) * 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}

function makeRainbowGradient(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number
): CanvasGradient {
  const gradient = ctx.createConicGradient(-Math.PI / 2, cx, cy);
  gradient.addColorStop(0, '#ff2e9f');
  gradient.addColorStop(0.16, '#ff8ad6');
  gradient.addColorStop(0.28, '#ffd2f1');
  gradient.addColorStop(0.4, '#a77bff');
  gradient.addColorStop(0.55, '#6ff6ff');
  gradient.addColorStop(0.72, '#7dffaf');
  gradient.addColorStop(0.86, '#ffe46b');
  gradient.addColorStop(1, '#ff2e9f');
  return gradient;
}

function createSprinkles(count: number): Sprinkle[] {
  return new Array(count).fill(null).map(() => ({
    x: Math.random() * SCENE_WIDTH,
    y: Math.random() * SCENE_HEIGHT,
    w: 2 + Math.random() * 3,
    h: 8 + Math.random() * 18,
    a: Math.random() * Math.PI,
    hue: 280 + Math.random() * 120,
    speed: 0.2 + Math.random() * 0.6
  }));
}

function makeBubble(randomizeY = false): Bubble {
  const r = 6 + Math.random() * 26;
  const speed = 0.3 + Math.random() * 1.2;

  return {
    x: Math.random() * SCENE_WIDTH,
    y: randomizeY
      ? SCENE_HEIGHT + 40 + Math.random() * (SCENE_HEIGHT * 0.35)
      : Math.random() * (SCENE_HEIGHT + 120),
    r,
    speed,
    baseSpeed: speed,
    hueShift: Math.random(),
    sparkle: Math.random() * 0.6 + 0.4,
    vx: (Math.random() - 0.5) * 0.5,
    phase: Math.random() * Math.PI * 2,
    impulse: 0
  };
}

function analyzeFrequencyData(
  frequencyData: Uint8Array,
  isPlaying: boolean,
  bassSmooth: number,
  bassPrev: number,
  kick: number
): {
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  bassSmooth: number;
  bassPrev: number;
  kick: number;
} {
  if (!isPlaying || frequencyData.length === 0) {
    return {
      bass: 0,
      mid: 0,
      treble: 0,
      energy: 0,
      bassSmooth: bassSmooth * 0.92,
      bassPrev: 0,
      kick: kick * 0.88
    };
  }

  const length = frequencyData.length;
  const third = Math.floor(length / 3);

  const bass = averageSlice(frequencyData, 0, third) / 255;
  const mid = averageSlice(frequencyData, third, third * 2) / 255;
  const treble = averageSlice(frequencyData, third * 2, length) / 255;
  const energy = bass * 0.6 + mid * 0.3 + treble * 0.1;

  const nextBassSmooth = bassSmooth * 0.82 + bass * 0.18;
  const delta = Math.max(0, bass - bassPrev);
  const nextKick = Math.max(kick * 0.9, delta * 1.6);

  return {
    bass,
    mid,
    treble,
    energy,
    bassSmooth: nextBassSmooth,
    bassPrev: bass,
    kick: nextKick
  };
}

function averageSlice(data: Uint8Array, start: number, end: number): number {
  if (end <= start) {
    return 0;
  }

  let sum = 0;
  for (let index = start; index < end; index += 1) {
    sum += data[index];
  }

  return sum / (end - start);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function seededRandom(seed: number): number {
  return fract(Math.sin(seed * 12.9898) * 43758.5453123);
}

function fract(value: number): number {
  return value - Math.floor(value);
}

export const bubblegumBlissVisualizer: VisualizerModule = {
  id: 'bubblegum-bliss',
  name: 'Bubblegum Bliss',
  tags: ['bubblegum', 'rainbow', 'bubbles', 'candy', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new BubblegumBlissVisualizer(canvas)
};
