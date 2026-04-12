import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const TAU = Math.PI * 2;
const FFT_SIZE = 2048;
const BINS = 256;
const PARTICLE_COUNT = 115;
const RADIAL_BAR_COUNT = 120;
const BASS_BIN_COUNT = 8;
const BASS_HISTORY_SIZE = 43;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: number;
  pulse: number;
  drift: number;
}

class SonicCandyVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;

  private readonly particles: Particle[] = [];
  private readonly bassHistory = new Array<number>(BASS_HISTORY_SIZE).fill(0);

  private beatPulse = 0;

  private readonly fxCanvas: HTMLCanvasElement;
  private readonly fxCtx: CanvasRenderingContext2D;

  public constructor(private readonly canvas: HTMLCanvasElement) {
    this.fxCanvas = document.createElement('canvas');
    const fxCtx = this.fxCanvas.getContext('2d');

    if (!fxCtx) {
      throw new Error('Could not create offscreen canvas context for Sonic Candy visualizer.');
    }

    this.fxCtx = fxCtx;

    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      this.particles.push(createParticle(true));
    }
  }

  public resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.dpr = dpr;

    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    this.fxCanvas.width = Math.floor(width * dpr);
    this.fxCanvas.height = Math.floor(height * dpr);
  }

  public render(frame: VisualizerFrame): void {
    const { ctx, frequencyData, timeData, isPlaying, time } = frame;

    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    this.fxCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.fxCtx.clearRect(0, 0, this.fxCanvas.width, this.fxCanvas.height);
    this.fxCtx.imageSmoothingEnabled = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    this.fxCtx.save();
    this.fxCtx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    this.fxCtx.scale(scale, scale);

    const safeFrequency = makeSafeFrequencyBins(frequencyData, BINS, time, isPlaying);
    const safeWaveform = makeSafeWaveform(timeData, time, isPlaying);

    const bass = getBassEnergy(safeFrequency);
    updateBassHistory(this.bassHistory, bass);
    const bassAverage = averageArray(this.bassHistory);
    const beatThreshold = bassAverage * 1.25 + 0.02;

    if (bass > beatThreshold) {
      this.beatPulse = 1;
    }
    this.beatPulse *= 0.9;

    drawBackground(ctx, time, bass, this.beatPulse);
    drawRadialGlow(this.fxCtx, time, bass, this.beatPulse);
    drawRadialSpectrum(this.fxCtx, safeFrequency, time, bass, this.beatPulse);
    drawWaveform(this.fxCtx, safeWaveform, time, bass, this.beatPulse);
    this.updateParticles(safeFrequency, time, bass, this.beatPulse);
    drawParticles(this.fxCtx, this.particles, this.beatPulse);
    compositeFx(ctx, this.fxCanvas);
    drawScanlines(ctx);

    this.fxCtx.restore();
    ctx.restore();
  }

  public dispose(): void {
    this.particles.length = 0;
    this.bassHistory.fill(0);
    this.beatPulse = 0;
  }

  private updateParticles(freq: Float32Array, time: number, bass: number, beatPulse: number): void {
    const timeSeconds = time * 0.001;

    for (let i = 0; i < this.particles.length; i += 1) {
      const particle = this.particles[i];
      const index = Math.max(0, Math.min(BINS - 1, Math.floor((particle.x / SCENE_WIDTH) * BINS)));
      const amp = freq[index] ?? 0.08;

      particle.vx += (Math.random() - 0.5) * 0.01 + Math.cos(timeSeconds * 0.8 + particle.drift) * 0.0014;
      particle.vy += (Math.random() - 0.5) * 0.008;
      particle.vy -= 0.006 + amp * 0.02 + bass * 0.012;

      particle.x += particle.vx;
      particle.y += particle.vy;

      particle.vx *= 0.992;
      particle.vy *= 0.985;

      if (particle.x < -100) {
        particle.x = SCENE_WIDTH + Math.random() * 60;
      } else if (particle.x > SCENE_WIDTH + 100) {
        particle.x = -Math.random() * 60;
      }

      if (particle.y < -140) {
        this.particles[i] = createParticle(false);
        continue;
      }

      particle.pulse = Math.max(particle.pulse * 0.9, amp * 0.42 + beatPulse * 0.12);
      particle.hue = (particle.hue + 0.08 + beatPulse * 1.4) % 360;
    }
  }
}

function createParticle(initial: boolean): Particle {
  const topBias = initial ? Math.random() ** 1.8 : Math.random() ** 2.4;
  return {
    x: Math.random() * SCENE_WIDTH,
    y: initial
      ? topBias * (SCENE_HEIGHT * 0.46)
      : SCENE_HEIGHT * (0.18 + Math.random() * 0.72),
    vx: (Math.random() - 0.5) * 0.25,
    vy: -(0.2 + Math.random() * 0.35),
    r: 16 + Math.random() * 34,
    hue: Math.random() * 360,
    pulse: 0,
    drift: Math.random() * 10
  };
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  time: number,
  bass: number,
  beatPulse: number
): void {
  const gradient = ctx.createLinearGradient(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  gradient.addColorStop(0, `hsl(${(time * 0.008) % 360} 78% 7%)`);
  gradient.addColorStop(0.55, 'hsl(292 88% 5.5%)');
  gradient.addColorStop(1, `hsl(${((time * 0.008) + 70) % 360} 92% 5%)`);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const topGlow = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.1,
    0,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.1,
    SCENE_WIDTH * 0.65
  );
  topGlow.addColorStop(0, `hsla(${(time * 0.02 + 300) % 360}, 90%, 60%, ${0.06 + bass * 0.06 + beatPulse * 0.04})`);
  topGlow.addColorStop(0.55, `hsla(${(time * 0.015 + 190) % 360}, 90%, 52%, 0.035)`);
  topGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const centerMist = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    0,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.45
  );
  centerMist.addColorStop(0, `rgba(255, 120, 255, ${0.03 + bass * 0.05})`);
  centerMist.addColorStop(1, 'rgba(255, 120, 255, 0)');
  ctx.fillStyle = centerMist;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function drawRadialGlow(
  ctx: CanvasRenderingContext2D,
  time: number,
  bass: number,
  beatPulse: number
): void {
  const cx = SCENE_WIDTH * 0.5;
  const cy = SCENE_HEIGHT * 0.5;
  const baseRadius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * (0.155 + bass * 0.03 + beatPulse * 0.015);

  const glow = ctx.createRadialGradient(cx, cy, baseRadius * 0.15, cx, cy, baseRadius * 1.55);
  glow.addColorStop(0, `hsla(${(time * 0.05 + 290) % 360}, 100%, 72%, ${0.17 + bass * 0.18 + beatPulse * 0.12})`);
  glow.addColorStop(0.45, `hsla(${(time * 0.06 + 180) % 360}, 100%, 62%, ${0.09 + bass * 0.09})`);
  glow.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, baseRadius * 1.55, 0, TAU);
  ctx.fill();
}

function drawRadialSpectrum(
  ctx: CanvasRenderingContext2D,
  freq: Float32Array,
  time: number,
  bass: number,
  beatPulse: number
): void {
  const cx = SCENE_WIDTH * 0.5;
  const cy = SCENE_HEIGHT * 0.5;
  const radius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * (0.275 + bass * 0.028 + beatPulse * 0.015);

  for (let i = 0; i < RADIAL_BAR_COUNT; i += 1) {
    const angle = (i / RADIAL_BAR_COUNT) * TAU + time * 0.00005;
    const sample = freq[Math.floor((i / RADIAL_BAR_COUNT) * freq.length)] ?? 0;
    const value = sample ** 1.45;

    const innerRadius = radius * (0.8 + 0.08 * Math.sin(time * 0.0008 + i * 0.2));
    const outerRadius = innerRadius + 44 + value * 250 + bass * 46;

    const x1 = cx + Math.cos(angle) * innerRadius;
    const y1 = cy + Math.sin(angle) * innerRadius;
    const x2 = cx + Math.cos(angle) * outerRadius;
    const y2 = cy + Math.sin(angle) * outerRadius;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = `hsla(${(i * 3 + time * 0.04) % 360}, 96%, ${68 + value * 16}%, ${0.72 + 0.28 * Math.min(1, value)})`;
    ctx.lineWidth = 2 + value * 2.8 + beatPulse * 0.9;
    ctx.shadowBlur = 10 + value * 18 + bass * 10;
    ctx.shadowColor = `hsla(${(i * 3 + time * 0.04) % 360}, 96%, 70%, 0.38)`;
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
}

function drawWaveform(
  ctx: CanvasRenderingContext2D,
  waveform: Float32Array,
  time: number,
  bass: number,
  beatPulse: number
): void {
  const lineGradient = ctx.createLinearGradient(0, 0, SCENE_WIDTH, 0);

  for (let stop = 0; stop <= 10; stop += 1) {
    const hue = ((stop / 10) * 360 + time * 0.08) % 360;
    lineGradient.addColorStop(stop / 10, `hsla(${hue}, 100%, 72%, 0.98)`);
  }

  const amplitude = SCENE_HEIGHT * (0.16 + bass * 0.05 + beatPulse * 0.02);

  const buildPath = (): void => {
    ctx.beginPath();
    for (let i = 0; i < waveform.length; i += 1) {
      const x = (i / Math.max(1, waveform.length - 1)) * SCENE_WIDTH;
      const y = SCENE_HEIGHT * 0.5 + waveform[i] * amplitude;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
  };

  ctx.save();
  ctx.strokeStyle = lineGradient;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  buildPath();
  ctx.lineWidth = 3.2;
  ctx.shadowBlur = 24 + bass * 18;
  ctx.shadowColor = 'rgba(255, 170, 255, 0.9)';
  ctx.stroke();

  ctx.globalCompositeOperation = 'lighter';

  buildPath();
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 7 + beatPulse * 1.2;
  ctx.shadowBlur = 34 + bass * 24;
  ctx.stroke();

  buildPath();
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 16 + bass * 6;
  ctx.shadowBlur = 50;
  ctx.stroke();

  ctx.restore();
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  beatPulse: number
): void {
  for (const particle of particles) {
    const radius = (particle.r + particle.pulse * 20) * (1 + beatPulse * 0.06);

    const gradient = ctx.createRadialGradient(
      particle.x,
      particle.y,
      0,
      particle.x,
      particle.y,
      radius
    );

    gradient.addColorStop(0, `hsla(${particle.hue}, 95%, 68%, 0.22)`);
    gradient.addColorStop(0.42, `hsla(${particle.hue}, 95%, 60%, 0.12)`);
    gradient.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, radius, 0, TAU);
    ctx.fill();

    const coreRadius = radius * 0.24;
    const core = ctx.createRadialGradient(
      particle.x,
      particle.y,
      0,
      particle.x,
      particle.y,
      coreRadius
    );
    core.addColorStop(0, `hsla(${particle.hue}, 100%, 80%, 0.22)`);
    core.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, coreRadius, 0, TAU);
    ctx.fill();
  }
}

function compositeFx(ctx: CanvasRenderingContext2D, fxCanvas: HTMLCanvasElement): void {
  ctx.globalCompositeOperation = 'source-over';

  ctx.drawImage(fxCanvas, 0, 0, fxCanvas.width, fxCanvas.height, 0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.filter = 'blur(7px)';
  ctx.globalAlpha = 0.62;
  ctx.drawImage(fxCanvas, 0, 0, fxCanvas.width, fxCanvas.height, 0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.filter = 'blur(18px)';
  ctx.globalAlpha = 0.22;
  ctx.drawImage(fxCanvas, 0, 0, fxCanvas.width, fxCanvas.height, 0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.filter = 'none';
  ctx.globalAlpha = 1;
}

function drawScanlines(ctx: CanvasRenderingContext2D): void {
  const scan = ctx.createLinearGradient(0, 0, 0, SCENE_HEIGHT);
  scan.addColorStop(0, 'rgba(255,255,255,0)');
  scan.addColorStop(0.5, 'rgba(255,255,255,0.025)');
  scan.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = scan;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
  ctx.globalCompositeOperation = 'source-over';
}

function makeSafeFrequencyBins(
  frequencyData: Uint8Array,
  take: number,
  time: number,
  isPlaying: boolean
): Float32Array {
  const out = new Float32Array(take);

  if (!isPlaying || frequencyData.length === 0) {
    for (let i = 0; i < take; i += 1) {
      out[i] = 0.12 + 0.04 * Math.sin(time * 0.002 + i * 0.1);
    }
    return out;
  }

  const step = Math.max(1, Math.floor(frequencyData.length / take));
  for (let i = 0; i < take; i += 1) {
    let max = 0;
    const start = i * step;
    const end = Math.min(frequencyData.length, start + step);

    for (let j = start; j < end; j += 1) {
      if (frequencyData[j] > max) {
        max = frequencyData[j];
      }
    }

    out[i] = max / 255;
  }

  return out;
}

function makeSafeWaveform(
  timeData: Uint8Array,
  time: number,
  isPlaying: boolean
): Float32Array {
  const out = new Float32Array(timeData.length > 0 ? timeData.length : FFT_SIZE);

  if (!isPlaying || timeData.length === 0) {
    for (let i = 0; i < out.length; i += 1) {
      out[i] = Math.sin(time * 0.002 + i * 0.06) * 0.18;
    }
    return out;
  }

  for (let i = 0; i < timeData.length; i += 1) {
    out[i] = timeData[i] / 128 - 1;
  }

  return out;
}

function getBassEnergy(freq: Float32Array): number {
  let bass = 0;
  const count = Math.min(BASS_BIN_COUNT, freq.length);

  for (let i = 0; i < count; i += 1) {
    bass += freq[i] ?? 0;
  }

  return count > 0 ? bass / count : 0;
}

function updateBassHistory(history: number[], bass: number): void {
  history.shift();
  history.push(bass);
}

function averageArray(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  let sum = 0;
  for (const value of values) {
    sum += value;
  }
  return sum / values.length;
}

export const sonicCandyVisualizer: VisualizerModule = {
  id: 'sonic-candy',
  name: 'Sonic Candy',
  tags: ['waveform', 'spectrum', 'particles', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new SonicCandyVisualizer(canvas)
};
