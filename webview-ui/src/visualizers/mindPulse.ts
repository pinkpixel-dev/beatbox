import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const TAU = Math.PI * 2;

const NODE_COUNT = 60;
const CONNECTION_DISTANCE_FACTOR = 0.5;
const AUDIO_BAND_GROUPS = 64;

const MAX_FLOW_PARTICLES = 140;
const MAX_WAVE_PARTICLES = 220;
const MAX_SHOCKWAVES = 8;

const BASE_NODE_SIZE = 4;
const NODE_RADIUS_FACTOR = 0.38;
const DEFAULT_SENSITIVITY = 1.5;

interface BeatDetectorState {
  history: number[];
  threshold: number;
  lastBeatMs: number;
  beatIntensity: number;
}

interface CameraShake {
  x: number;
  y: number;
}

class PulseNode {
  public x = 0;
  public y = 0;
  public size = BASE_NODE_SIZE;
  public targetSize = BASE_NODE_SIZE;
  public pulsePhase = Math.random() * TAU;
  public activity = 0;
  public beatBounce = 0;
  public beatScale = 1;
  public lastBeatTime = -999;

  public constructor(
    public readonly baseX: number,
    public readonly baseY: number,
    public readonly index: number,
    public readonly total: number
  ) {
    this.x = baseX;
    this.y = baseY;
  }

  public update(
    audioBands: Float32Array,
    time: number,
    beatHit: boolean,
    beatIntensity: number,
    centerX: number,
    centerY: number,
    waveParticles: WaveParticle[]
  ): void {
    const band = sampleNodeBand(audioBands, this.index, this.total);
    this.activity = Math.min(band * DEFAULT_SENSITIVITY, 1.5);

    if (beatHit && time - this.lastBeatTime > 0.1) {
      this.lastBeatTime = time;
      this.beatBounce = beatIntensity * 40;
      this.beatScale = 1 + beatIntensity * 0.8;

      if (beatIntensity > 0.58) {
        const burstCount = 2 + Math.floor(beatIntensity * 4);
        for (let i = 0; i < burstCount && waveParticles.length < MAX_WAVE_PARTICLES; i += 1) {
          waveParticles.push(new WaveParticle(this.x, this.y, beatIntensity));
        }
      }
    }

    this.beatBounce *= 0.85;
    this.beatScale += (1 - this.beatScale) * 0.15;

    this.targetSize = (BASE_NODE_SIZE + this.activity * 30) * this.beatScale;
    this.size += (this.targetSize - this.size) * 0.25;

    const angle = Math.atan2(this.baseY - centerY, this.baseX - centerX);
    const bounceX = Math.cos(angle) * this.beatBounce;
    const bounceY = Math.sin(angle) * this.beatBounce;

    const shake = this.activity * 20;
    const shakeX = Math.sin(time * 5 + this.index) * shake;
    const shakeY = Math.cos(time * 5 + this.index) * shake;

    this.x = this.baseX + bounceX + shakeX;
    this.y = this.baseY + bounceY + shakeY;

    this.pulsePhase += 0.15 + this.activity * 0.3;
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    const hue = 180 + this.activity * 120;
    const brightness = 50 + this.activity * 35;
    const safeSize = Math.max(0.5, this.size);

    ctx.shadowBlur = 25 + this.activity * 50;
    ctx.shadowColor = `hsl(${hue}, 100%, ${brightness}%)`;

    const coreGradient = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, safeSize);
    coreGradient.addColorStop(0, `hsl(${hue}, 100%, 95%)`);
    coreGradient.addColorStop(0.3, `hsl(${hue}, 100%, 70%)`);
    coreGradient.addColorStop(1, `hsla(${hue}, 100%, 40%, 0)`);

    ctx.fillStyle = coreGradient;
    ctx.beginPath();
    ctx.arc(this.x, this.y, safeSize, 0, TAU);
    ctx.fill();

    const pulseRadius = Math.max(1, safeSize + Math.sin(this.pulsePhase) * 5 + this.activity * 12);
    ctx.strokeStyle = `hsla(${hue}, 100%, 65%, ${0.5 + this.activity * 0.4})`;
    ctx.lineWidth = 2.5 + this.activity * 3;
    ctx.beginPath();
    ctx.arc(this.x, this.y, pulseRadius, 0, TAU);
    ctx.stroke();

    if (this.activity > 0.4 || this.beatScale > 1.1) {
      const outerPulse = Math.max(1, pulseRadius + 10);
      ctx.strokeStyle = `hsla(${hue + 20}, 100%, 75%, ${this.activity * 0.4})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, outerPulse, 0, TAU);
      ctx.stroke();
    }

    ctx.shadowBlur = 0;
  }
}

class PulseConnection {
  public activity = 0;
  public flowPhase = Math.random() * TAU;
  public beatPulse = 0;

  public constructor(
    public readonly node1: PulseNode,
    public readonly node2: PulseNode
  ) {}

  public update(
    beatHit: boolean,
    beatIntensity: number,
    particles: FlowParticle[]
  ): void {
    this.activity = Math.max(this.node1.activity, this.node2.activity);
    this.flowPhase += 0.1 + this.activity * 0.2;

    if (beatHit) {
      this.beatPulse = beatIntensity;
    }
    this.beatPulse *= 0.9;

    if (
      this.activity > 0.6 &&
      Math.random() > 0.94 &&
      particles.length < MAX_FLOW_PARTICLES
    ) {
      particles.push(
        new FlowParticle(
          this.node1.x,
          this.node1.y,
          this.node2.x,
          this.node2.y,
          this.activity
        )
      );
    }
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    if (this.activity < 0.15 && this.beatPulse < 0.1) {
      return;
    }

    const intensity = Math.max(this.activity, this.beatPulse);
    const hue = 180 + intensity * 100;
    const alpha = intensity * 0.8;

    const flowOffset = Math.sin(this.flowPhase) * 25;
    const midX = (this.node1.x + this.node2.x) * 0.5 + flowOffset;
    const midY = (this.node1.y + this.node2.y) * 0.5 + flowOffset;

    const gradient = ctx.createLinearGradient(
      this.node1.x,
      this.node1.y,
      this.node2.x,
      this.node2.y
    );
    gradient.addColorStop(0, `hsla(${hue}, 100%, 55%, ${alpha * 0.9})`);
    gradient.addColorStop(0.5, `hsla(${hue + 25}, 100%, 75%, ${alpha})`);
    gradient.addColorStop(1, `hsla(${hue}, 100%, 55%, ${alpha * 0.9})`);

    ctx.strokeStyle = gradient;
    ctx.lineWidth = 2 + intensity * 5;
    ctx.shadowBlur = intensity * 30;
    ctx.shadowColor = `hsl(${hue}, 100%, 65%)`;

    ctx.beginPath();
    ctx.moveTo(this.node1.x, this.node1.y);
    ctx.quadraticCurveTo(midX, midY, this.node2.x, this.node2.y);
    ctx.stroke();

    ctx.shadowBlur = 0;
  }
}

class FlowParticle {
  public life = 1;
  public hue = 180 + Math.random() * 100;
  public size: number;
  public rotation = Math.random() * TAU;
  public rotationSpeed = (Math.random() - 0.5) * 0.3;
  public vx: number;
  public vy: number;

  public constructor(
    public x: number,
    public y: number,
    x2: number,
    y2: number,
    intensity: number
  ) {
    const angle = Math.atan2(y2 - y, x2 - x) + (Math.random() - 0.5) * 0.6;
    const speed = 4 + intensity * 6;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.size = 2.5 + Math.random() * 5 * intensity;
  }

  public update(): boolean {
    this.x += this.vx;
    this.y += this.vy;
    this.life -= 0.012;
    this.vx *= 0.96;
    this.vy *= 0.96;
    this.rotation += this.rotationSpeed;

    return this.life > 0.02;
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    const radius = Math.max(0.1, this.size * this.life);

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);

    ctx.shadowBlur = 18;
    ctx.shadowColor = `hsl(${this.hue}, 100%, 65%)`;

    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    gradient.addColorStop(0, `hsla(${this.hue}, 100%, 85%, ${this.life})`);
    gradient.addColorStop(1, `hsla(${this.hue}, 100%, 50%, 0)`);

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.restore();
  }
}

class WaveParticle {
  public vx: number;
  public vy: number;
  public life = 1;
  public size: number;
  public hue = 180 + Math.random() * 120;

  public constructor(
    public x: number,
    public y: number,
    intensity: number
  ) {
    const angle = Math.random() * TAU;
    const speed = 3 + Math.random() * 5 * intensity;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.size = 4 + intensity * 8;
  }

  public update(): boolean {
    this.x += this.vx;
    this.y += this.vy;
    this.life -= 0.018;
    this.vx *= 0.94;
    this.vy *= 0.94;

    return this.life > 0.02;
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    const radius = Math.max(0.1, this.size * this.life * 0.6);

    ctx.shadowBlur = 15;
    ctx.shadowColor = `hsl(${this.hue}, 100%, 65%)`;
    ctx.fillStyle = `hsla(${this.hue}, 100%, 75%, ${this.life * 0.9})`;

    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, TAU);
    ctx.fill();

    ctx.shadowBlur = 0;
  }
}

class Shockwave {
  public radius = 0;
  public maxRadius: number;
  public life = 1;
  public hue = 180 + Math.random() * 100;

  public constructor(
    public readonly x: number,
    public readonly y: number,
    public readonly intensity: number
  ) {
    this.maxRadius = 200 + intensity * 300;
  }

  public update(): boolean {
    this.radius += 15 + this.intensity * 20;
    this.life -= 0.02;

    return this.life > 0.02 && this.radius < this.maxRadius;
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = `hsla(${this.hue}, 100%, 70%, ${this.life * this.intensity})`;
    ctx.lineWidth = 3 + this.intensity * 5;
    ctx.shadowBlur = 20;
    ctx.shadowColor = `hsl(${this.hue}, 100%, 60%)`;

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, TAU);
    ctx.stroke();

    ctx.shadowBlur = 0;
  }
}

class MindPulseVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;

  private nodes: PulseNode[] = [];
  private connections: PulseConnection[] = [];
  private particles: FlowParticle[] = [];
  private waveParticles: WaveParticle[] = [];
  private shockwaves: Shockwave[] = [];

  private readonly beatDetector: BeatDetectorState = {
    history: [],
    threshold: 0,
    lastBeatMs: 0,
    beatIntensity: 0
  };

  private readonly cameraShake: CameraShake = { x: 0, y: 0 };
  private globalPulse = 0;

  public constructor(private readonly canvas: HTMLCanvasElement) {}

  public resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.dpr = dpr;

    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    this.rebuildScene();
  }

  public render(frame: VisualizerFrame): void {
    const { ctx, frequencyData, isPlaying, time } = frame;
    const timeSeconds = time * 0.001;

    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;

    const audioBands = makeFrequencyBands(frequencyData, AUDIO_BAND_GROUPS, timeSeconds, isPlaying);
    const beatHit = detectBeat(this.beatDetector, frequencyData, time);
    const bass = average(audioBands.slice(0, 8));
    const mid = average(audioBands.slice(8, 28));
    const avgIntensity = (bass + mid) * 0.5;

    this.cameraShake.x *= 0.85;
    this.cameraShake.y *= 0.85;
    this.globalPulse += 0.02 + this.beatDetector.beatIntensity * 0.08;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);
    ctx.translate(this.cameraShake.x, this.cameraShake.y);

    drawBackground(ctx, avgIntensity, bass, timeSeconds, this.globalPulse, this.beatDetector.beatIntensity);

    const centerX = SCENE_WIDTH * 0.5;
    const centerY = SCENE_HEIGHT * 0.5;

    for (let i = 0; i < this.shockwaves.length; i += 1) {
      this.shockwaves[i]?.draw(ctx);
    }

    for (let i = 0; i < this.nodes.length; i += 1) {
      this.nodes[i]?.update(
        audioBands,
        timeSeconds,
        beatHit,
        this.beatDetector.beatIntensity,
        centerX,
        centerY,
        this.waveParticles
      );
    }

    for (let i = 0; i < this.connections.length; i += 1) {
      this.connections[i]?.update(beatHit, this.beatDetector.beatIntensity, this.particles);
    }

    this.shockwaves = this.shockwaves.filter((wave) => wave.update());
    this.particles = this.particles.filter((particle) => particle.update());
    this.waveParticles = this.waveParticles.filter((particle) => particle.update());

    for (let i = 0; i < this.connections.length; i += 1) {
      this.connections[i]?.draw(ctx);
    }

    for (let i = 0; i < this.particles.length; i += 1) {
      this.particles[i]?.draw(ctx);
    }

    for (let i = 0; i < this.waveParticles.length; i += 1) {
      this.waveParticles[i]?.draw(ctx);
    }

    for (let i = 0; i < this.nodes.length; i += 1) {
      this.nodes[i]?.draw(ctx);
    }

    drawCenterCore(ctx, bass, mid, timeSeconds, this.beatDetector.beatIntensity);
    drawVignette(ctx);

    ctx.restore();

    if (beatHit && this.shockwaves.length < MAX_SHOCKWAVES) {
      this.shockwaves.push(
        new Shockwave(SCENE_WIDTH * 0.5, SCENE_HEIGHT * 0.5, this.beatDetector.beatIntensity)
      );
    }
  }

  public dispose(): void {
    this.nodes.length = 0;
    this.connections.length = 0;
    this.particles.length = 0;
    this.waveParticles.length = 0;
    this.shockwaves.length = 0;
    this.beatDetector.history.length = 0;
  }

  private rebuildScene(): void {
    this.nodes.length = 0;
    this.connections.length = 0;

    const radius = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * NODE_RADIUS_FACTOR;
    const centerX = SCENE_WIDTH * 0.5;
    const centerY = SCENE_HEIGHT * 0.5;

    for (let i = 0; i < NODE_COUNT; i += 1) {
      const angle = (i / NODE_COUNT) * TAU;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      this.nodes.push(new PulseNode(x, y, i, NODE_COUNT));
    }

    const maxDist = radius * CONNECTION_DISTANCE_FACTOR;
    for (let i = 0; i < this.nodes.length; i += 1) {
      for (let j = i + 1; j < this.nodes.length; j += 1) {
        const a = this.nodes[i];
        const b = this.nodes[j];
        if (!a || !b) {
          continue;
        }

        const dist = Math.hypot(a.baseX - b.baseX, a.baseY - b.baseY);
        if (dist < maxDist) {
          this.connections.push(new PulseConnection(a, b));
        }
      }
    }
  }
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  avgIntensity: number,
  bass: number,
  time: number,
  globalPulse: number,
  beatIntensity: number
): void {
  const bgHue = 200 + avgIntensity * 90;

  ctx.fillStyle = 'rgba(5, 5, 10, 0.2)';
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const centerGradient = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    0,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    Math.max(SCENE_WIDTH, SCENE_HEIGHT) * 0.55
  );
  centerGradient.addColorStop(
    0,
    `hsla(${bgHue}, 65%, 18%, ${avgIntensity * 0.2 + beatIntensity * 0.15})`
  );
  centerGradient.addColorStop(0.5, `hsla(${bgHue}, 55%, 12%, ${avgIntensity * 0.1})`);
  centerGradient.addColorStop(1, 'rgba(5, 5, 10, 0)');

  ctx.fillStyle = centerGradient;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.06 + bass * 0.08;

  const ambientCount = 4;
  for (let i = 0; i < ambientCount; i += 1) {
    const angle = (i / ambientCount) * TAU + time * 0.08;
    const dist = 120 + i * 55 + Math.sin(globalPulse + i) * 20;
    const x = SCENE_WIDTH * 0.5 + Math.cos(angle) * dist;
    const y = SCENE_HEIGHT * 0.5 + Math.sin(angle * 1.2) * (90 + i * 20);
    const r = 140 + i * 40 + bass * 90;

    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, `hsla(${190 + i * 35}, 100%, 60%, 0.35)`);
    glow.addColorStop(0.4, `hsla(${220 + i * 30}, 100%, 50%, 0.12)`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawCenterCore(
  ctx: CanvasRenderingContext2D,
  bass: number,
  mid: number,
  time: number,
  beatIntensity: number
): void {
  const x = SCENE_WIDTH * 0.5;
  const y = SCENE_HEIGHT * 0.5;
  const pulse = 1 + bass * 0.35 + Math.sin(time * 2.2) * 0.04 + beatIntensity * 0.12;
  const coreRadius = 48 * pulse;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const glow = ctx.createRadialGradient(x, y, 0, x, y, coreRadius * 4.5);
  glow.addColorStop(0, `hsla(${200 + mid * 80}, 100%, 92%, 0.7)`);
  glow.addColorStop(0.18, `hsla(${220 + bass * 100}, 100%, 70%, 0.45)`);
  glow.addColorStop(0.5, `hsla(${260 + beatIntensity * 40}, 100%, 55%, 0.18)`);
  glow.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, coreRadius * 4.5, 0, TAU);
  ctx.fill();

  for (let i = 0; i < 3; i += 1) {
    const ringRadius = coreRadius + i * 18 + Math.sin(time * (1.6 + i * 0.35)) * 4;
    ctx.strokeStyle = `hsla(${190 + i * 25 + mid * 60}, 100%, ${65 + i * 5}%, ${0.25 + bass * 0.25})`;
    ctx.lineWidth = 4 - i * 0.8;
    ctx.beginPath();
    ctx.arc(x, y, ringRadius, 0, TAU);
    ctx.stroke();
  }

  ctx.restore();
}

function drawVignette(ctx: CanvasRenderingContext2D): void {
  const vignette = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.18,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.75
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(0.72, 'rgba(0,0,0,0.08)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.42)');

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function makeFrequencyBands(
  frequencyData: Uint8Array,
  count: number,
  time: number,
  isPlaying: boolean
): Float32Array {
  const out = new Float32Array(count);

  if (!isPlaying || frequencyData.length === 0) {
    for (let i = 0; i < count; i += 1) {
      out[i] = clamp(0.08 + 0.06 * Math.sin(time * 1.8 + i * 0.28), 0, 1);
    }
    return out;
  }

  const step = Math.max(1, Math.floor(frequencyData.length / count));
  for (let i = 0; i < count; i += 1) {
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

function detectBeat(
  beatDetector: BeatDetectorState,
  frequencyData: Uint8Array,
  timeMs: number
): boolean {
  if (frequencyData.length === 0) {
    beatDetector.beatIntensity *= 0.92;
    return false;
  }

  const bassWindow = Math.min(10, frequencyData.length);
  let bass = 0;
  for (let i = 0; i < bassWindow; i += 1) {
    bass += frequencyData[i] ?? 0;
  }
  bass /= Math.max(1, bassWindow);

  beatDetector.history.push(bass);
  if (beatDetector.history.length > 30) {
    beatDetector.history.shift();
  }

  const avg = average(beatDetector.history);
  beatDetector.threshold = avg * 1.3;

  if (bass > beatDetector.threshold && timeMs - beatDetector.lastBeatMs > 200) {
    beatDetector.lastBeatMs = timeMs;
    beatDetector.beatIntensity = Math.min((bass - beatDetector.threshold) / 100, 1);
    return true;
  }

  beatDetector.beatIntensity *= 0.92;
  return false;
}

function sampleNodeBand(audioBands: Float32Array, index: number, total: number): number {
  if (audioBands.length === 0) {
    return 0;
  }

  const freqRange = Math.max(1, Math.floor(audioBands.length / 3));
  const startIdx = Math.floor((index / total) * freqRange);

  let sum = 0;
  let count = 0;
  for (let i = 0; i < 5; i += 1) {
    const value = audioBands[startIdx + i];
    if (value !== undefined) {
      sum += value;
      count += 1;
    }
  }

  return count > 0 ? sum / count : 0;
}

function average(values: ArrayLike<number>): number {
  if (values.length === 0) {
    return 0;
  }

  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i] ?? 0;
  }
  return sum / values.length;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export const mindPulseVisualizer: VisualizerModule = {
  id: 'mind-pulse',
  name: 'Mind Pulse',
  tags: ['neural', 'nodes', 'connections', 'reactive', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new MindPulseVisualizer(canvas)
};
