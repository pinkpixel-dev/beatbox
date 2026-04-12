import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

const SCENE_WIDTH = 1600;
const SCENE_HEIGHT = 900;
const TAU = Math.PI * 2;

const NODE_COUNT = 88;
const MAX_CONNECTIONS_PER_NODE = 5;
const AUDIO_BANDS = 64;

const MAX_SIGNAL_PARTICLES = 220;
const MAX_SPARK_PARTICLES = 180;
const MAX_SHOCK_RINGS = 10;

interface NeuralNode {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  radius: number;
  baseRadius: number;
  activity: number;
  glow: number;
  bandIndex: number;
  pulsePhase: number;
  fireCooldown: number;
}

interface NeuralEdge {
  a: number;
  b: number;
  restLength: number;
  activity: number;
  flowPhase: number;
  pulse: number;
}

interface SignalParticle {
  edgeIndex: number;
  t: number;
  speed: number;
  life: number;
  age: number;
  size: number;
  hueShift: number;
  direction: 1 | -1;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  hue: number;
}

interface ShockRing {
  radius: number;
  life: number;
  maxRadius: number;
  strength: number;
}

interface BeatState {
  history: number[];
  threshold: number;
  lastBeatMs: number;
  intensity: number;
}

class NeuralSynapseVisualizer implements VisualizerInstance {
  private width = 0;
  private height = 0;
  private dpr = 1;

  private nodes: NeuralNode[] = [];
  private edges: NeuralEdge[] = [];
  private signalParticles: SignalParticle[] = [];
  private sparkParticles: SparkParticle[] = [];
  private shockRings: ShockRing[] = [];

  private beat: BeatState = {
    history: [],
    threshold: 0,
    lastBeatMs: 0,
    intensity: 0
  };

  public constructor(private readonly canvas: HTMLCanvasElement) {}

  public resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.dpr = dpr;

    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    this.buildGraph();
  }

  public render(frame: VisualizerFrame): void {
    const { ctx, frequencyData, isPlaying, time } = frame;
    const timeSeconds = time * 0.001;

    const scale = Math.min(this.width / SCENE_WIDTH, this.height / SCENE_HEIGHT);
    const offsetX = (this.width - SCENE_WIDTH * scale) * 0.5;
    const offsetY = (this.height - SCENE_HEIGHT * scale) * 0.5;

    const audioBands = makeFrequencyBands(frequencyData, AUDIO_BANDS, timeSeconds, isPlaying);
    const avgEnergy = average(audioBands);
    const bassEnergy = averageSlice(audioBands, 0, 8);
    const midEnergy = averageSlice(audioBands, 8, 26);
    const trebleEnergy = averageSlice(audioBands, 26, audioBands.length);

    const beatHit = updateBeat(this.beat, frequencyData, time);
    if (beatHit && this.shockRings.length < MAX_SHOCK_RINGS) {
      this.shockRings.push({
        radius: 0,
        life: 1,
        maxRadius: 220 + this.beat.intensity * 320,
        strength: this.beat.intensity
      });
    }

    updateNodes(this.nodes, audioBands, timeSeconds, this.beat.intensity, beatHit);
    updateEdges(
      this.nodes,
      this.edges,
      this.signalParticles,
      this.sparkParticles,
      timeSeconds,
      this.beat.intensity,
      beatHit
    );
    updateSignalParticles(this.signalParticles);
    updateSparkParticles(this.sparkParticles);
    updateShockRings(this.shockRings);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    drawBackground(ctx, timeSeconds, avgEnergy, bassEnergy, trebleEnergy);
    drawEEGRings(ctx, timeSeconds, avgEnergy, bassEnergy);
    drawShockRings(ctx, this.shockRings);
    drawEdges(ctx, this.nodes, this.edges, timeSeconds, avgEnergy);
    drawSignalParticles(ctx, this.nodes, this.edges, this.signalParticles);
    drawSparkParticles(ctx, this.sparkParticles);
    drawNodes(ctx, this.nodes, timeSeconds, avgEnergy, bassEnergy);
    drawCoreGlow(ctx, timeSeconds, avgEnergy, bassEnergy, midEnergy);
    drawVignette(ctx);

    ctx.restore();
  }

  public dispose(): void {
    this.nodes.length = 0;
    this.edges.length = 0;
    this.signalParticles.length = 0;
    this.sparkParticles.length = 0;
    this.shockRings.length = 0;
    this.beat.history.length = 0;
  }

  private buildGraph(): void {
    this.nodes = [];
    this.edges = [];
    this.signalParticles = [];
    this.sparkParticles = [];
    this.shockRings = [];
    this.beat.history = [];
    this.beat.threshold = 0;
    this.beat.lastBeatMs = 0;
    this.beat.intensity = 0;

    const cx = SCENE_WIDTH * 0.5;
    const cy = SCENE_HEIGHT * 0.5;

    // Bigger footprint so it fills more of the webview
    const maxR = Math.min(SCENE_WIDTH, SCENE_HEIGHT) * 0.39;

    for (let i = 0; i < NODE_COUNT; i += 1) {
      const angle = Math.random() * TAU;
      const spread = Math.pow(Math.random(), 0.74);
      const radius = spread * maxR;

      const x = cx + Math.cos(angle) * radius * randomRange(0.9, 1.13);
      const y = cy + Math.sin(angle) * radius * randomRange(0.84, 1.1);

      this.nodes.push({
        x,
        y,
        baseX: x,
        baseY: y,
        vx: 0,
        vy: 0,
        radius: randomRange(3, 5),
        baseRadius: randomRange(2.5, 5.5),
        activity: 0,
        glow: 0,
        bandIndex: Math.floor(Math.random() * 4),
        pulsePhase: Math.random() * TAU,
        fireCooldown: Math.random() * 0.6
      });
    }

    const neighborLists: number[][] = this.nodes.map(() => []);

    for (let i = 0; i < this.nodes.length; i += 1) {
      const distances: Array<{ index: number; dist: number }> = [];

      for (let j = 0; j < this.nodes.length; j += 1) {
        if (i === j) continue;

        const dx = this.nodes[j].baseX - this.nodes[i].baseX;
        const dy = this.nodes[j].baseY - this.nodes[i].baseY;
        const dist = Math.hypot(dx, dy);
        distances.push({ index: j, dist });
      }

      distances.sort((a, b) => a.dist - b.dist);

      const targetConnections = 2 + Math.floor(Math.random() * (MAX_CONNECTIONS_PER_NODE - 1));
      for (let k = 0; k < distances.length && neighborLists[i].length < targetConnections; k += 1) {
        const candidate = distances[k];
        if (!candidate) continue;

        // Slightly larger connection radius so the expanded cluster still feels connected
        if (candidate.dist > maxR * 0.42) {
          break;
        }

        if (!neighborLists[i].includes(candidate.index)) {
          neighborLists[i].push(candidate.index);
        }
      }
    }

    const seen = new Set<string>();

    for (let i = 0; i < neighborLists.length; i += 1) {
      for (const j of neighborLists[i] ?? []) {
        const a = Math.min(i, j);
        const b = Math.max(i, j);
        const key = `${a}-${b}`;

        if (seen.has(key)) continue;
        seen.add(key);

        const dx = this.nodes[b].baseX - this.nodes[a].baseX;
        const dy = this.nodes[b].baseY - this.nodes[a].baseY;
        const dist = Math.hypot(dx, dy);

        this.edges.push({
          a,
          b,
          restLength: dist,
          activity: 0,
          flowPhase: Math.random() * TAU,
          pulse: 0
        });
      }
    }
  }
}

function updateNodes(
  nodes: NeuralNode[],
  audioBands: Float32Array,
  timeSeconds: number,
  beatIntensity: number,
  beatHit: boolean
): void {
  const centerX = SCENE_WIDTH * 0.5;
  const centerY = SCENE_HEIGHT * 0.5;

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!node) continue;

    const bandValue = sampleBandGroup(audioBands, node.bandIndex);
    node.activity = bandValue;
    node.glow += (bandValue - node.glow) * 0.22;

    const dxToCenter = node.baseX - centerX;
    const dyToCenter = node.baseY - centerY;
    const distToCenter = Math.max(1, Math.hypot(dxToCenter, dyToCenter));
    const nx = dxToCenter / distToCenter;
    const ny = dyToCenter / distToCenter;

    const pulseOffset = Math.sin(timeSeconds * (1.8 + node.bandIndex * 0.5) + node.pulsePhase);
    const radialPush = beatIntensity * 16 + bandValue * 9;
    const jitter = 1.4 + bandValue * 3.8 + (beatHit ? 1.9 : 0);

    const targetX =
      node.baseX +
      nx * pulseOffset * radialPush +
      Math.sin(timeSeconds * 2.4 + i * 0.73) * jitter;

    const targetY =
      node.baseY +
      ny * pulseOffset * radialPush +
      Math.cos(timeSeconds * 2.1 + i * 0.59) * jitter;

    node.vx += (targetX - node.x) * 0.045;
    node.vy += (targetY - node.y) * 0.045;
    node.vx *= 0.82;
    node.vy *= 0.82;
    node.x += node.vx;
    node.y += node.vy;

    node.radius =
      node.baseRadius +
      bandValue * 7.5 +
      beatIntensity * 2.8 +
      Math.max(0, Math.sin(timeSeconds * 3.2 + node.pulsePhase)) * 1.1;

    node.fireCooldown -= 0.016;
  }
}

function updateEdges(
  nodes: NeuralNode[],
  edges: NeuralEdge[],
  signalParticles: SignalParticle[],
  sparkParticles: SparkParticle[],
  timeSeconds: number,
  beatIntensity: number,
  beatHit: boolean
): void {
  for (let i = 0; i < edges.length; i += 1) {
    const edge = edges[i];
    if (!edge) continue;

    const a = nodes[edge.a];
    const b = nodes[edge.b];
    if (!a || !b) continue;

    const edgeEnergy = (a.activity + b.activity) * 0.5;
    edge.activity += (edgeEnergy - edge.activity) * 0.18;
    edge.flowPhase += 0.08 + edge.activity * 0.18 + beatIntensity * 0.08;
    edge.pulse *= 0.91;

    const bandContrast = Math.abs(a.activity - b.activity);

    if (bandContrast > 0.18 && Math.random() < bandContrast * 0.05) {
      edge.pulse = Math.max(edge.pulse, 0.8);
    }

    const fireChance =
      0.003 +
      edge.activity * 0.015 +
      beatIntensity * 0.024 +
      (beatHit ? 0.024 : 0);

    if (signalParticles.length < MAX_SIGNAL_PARTICLES && Math.random() < fireChance) {
      const direction: 1 | -1 = Math.random() > 0.5 ? 1 : -1;

      signalParticles.push({
        edgeIndex: i,
        t: direction === 1 ? 0 : 1,
        direction,
        speed: randomRange(0.012, 0.028) + edge.activity * 0.045 + beatIntensity * 0.028,
        life: randomRange(0.75, 1.4),
        age: 0,
        size: randomRange(1.4, 3.2) + edge.activity * 1.6,
        hueShift: randomRange(-20, 30)
      });

      if (sparkParticles.length < MAX_SPARK_PARTICLES && edge.activity > 0.42) {
        const sparkCount = 1 + Math.floor(edge.activity * 3 + beatIntensity * 2);
        const spawnX = (a.x + b.x) * 0.5;
        const spawnY = (a.y + b.y) * 0.5;

        for (let s = 0; s < sparkCount && sparkParticles.length < MAX_SPARK_PARTICLES; s += 1) {
          sparkParticles.push(makeSpark(spawnX, spawnY, edge.activity, beatIntensity));
        }
      }
    }

    if (beatHit && edge.activity > 0.28) {
      edge.pulse = Math.max(edge.pulse, beatIntensity);
    }
  }

  void timeSeconds;
}

function updateSignalParticles(signalParticles: SignalParticle[]): void {
  for (let i = signalParticles.length - 1; i >= 0; i -= 1) {
    const particle = signalParticles[i];
    if (!particle) continue;

    particle.t += particle.speed * particle.direction;
    particle.age += 1 / 60;

    const outOfBounds = particle.t < 0 || particle.t > 1;
    const expired = particle.age > particle.life;

    if (outOfBounds || expired) {
      signalParticles.splice(i, 1);
    }
  }
}

function updateSparkParticles(sparkParticles: SparkParticle[]): void {
  for (let i = sparkParticles.length - 1; i >= 0; i -= 1) {
    const spark = sparkParticles[i];
    if (!spark) continue;

    spark.x += spark.vx;
    spark.y += spark.vy;
    spark.vx *= 0.96;
    spark.vy *= 0.96;
    spark.life -= 0.022;
    spark.size *= 0.988;

    if (spark.life <= 0.02 || spark.size <= 0.2) {
      sparkParticles.splice(i, 1);
    }
  }
}

function updateShockRings(shockRings: ShockRing[]): void {
  for (let i = shockRings.length - 1; i >= 0; i -= 1) {
    const ring = shockRings[i];
    if (!ring) continue;

    ring.radius += 10 + ring.strength * 14;
    ring.life -= 0.022;

    if (ring.life <= 0.02 || ring.radius >= ring.maxRadius) {
      shockRings.splice(i, 1);
    }
  }
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  timeSeconds: number,
  avgEnergy: number,
  bassEnergy: number,
  trebleEnergy: number
): void {
  const bg = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.48,
    SCENE_WIDTH * 0.05,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.72
  );

  bg.addColorStop(0, `rgba(10, 22, 38, ${0.88 - avgEnergy * 0.08})`);
  bg.addColorStop(0.28, `rgba(6, 12, 28, ${0.96 - avgEnergy * 0.05})`);
  bg.addColorStop(0.7, 'rgba(3, 6, 14, 0.98)');
  bg.addColorStop(1, '#02040a');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.05 + avgEnergy * 0.07;

  for (let i = 0; i < 6; i += 1) {
    const angle = timeSeconds * 0.08 + i * 0.9;
    const x = SCENE_WIDTH * 0.5 + Math.cos(angle) * (110 + i * 36);
    const y = SCENE_HEIGHT * 0.5 + Math.sin(angle * 1.4) * (70 + i * 18);
    const radius = 130 + i * 42 + bassEnergy * 60 + trebleEnergy * 20;

    const fog = ctx.createRadialGradient(x, y, 0, x, y, radius);
    fog.addColorStop(0, `hsla(${210 + i * 12}, 100%, 55%, 0.28)`);
    fog.addColorStop(0.45, `hsla(${280 + i * 10}, 100%, 52%, 0.08)`);
    fog.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = fog;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawEEGRings(
  ctx: CanvasRenderingContext2D,
  timeSeconds: number,
  avgEnergy: number,
  bassEnergy: number
): void {
  const cx = SCENE_WIDTH * 0.5;
  const cy = SCENE_HEIGHT * 0.5;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = 1.2 + bassEnergy * 1.2;
  ctx.globalAlpha = 0.08 + avgEnergy * 0.12;

  for (let i = 0; i < 5; i += 1) {
    const radius = 110 + i * 72 + Math.sin(timeSeconds * 1.1 + i * 0.8) * (5 + bassEnergy * 8);
    ctx.strokeStyle = `hsla(${200 + i * 18}, 95%, 62%, ${0.15 + avgEnergy * 0.18})`;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.stroke();
  }

  ctx.restore();
}

function drawShockRings(ctx: CanvasRenderingContext2D, shockRings: ShockRing[]): void {
  const cx = SCENE_WIDTH * 0.5;
  const cy = SCENE_HEIGHT * 0.5;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (const ring of shockRings) {
    ctx.strokeStyle = `hsla(${200 + ring.strength * 80}, 100%, 68%, ${ring.life * 0.42})`;
    ctx.lineWidth = 2 + ring.strength * 3.5;
    ctx.shadowBlur = 16 + ring.strength * 14;
    ctx.shadowColor = `hsla(${210 + ring.strength * 60}, 100%, 60%, 0.65)`;

    ctx.beginPath();
    ctx.arc(cx, cy, ring.radius, 0, TAU);
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawEdges(
  ctx: CanvasRenderingContext2D,
  nodes: NeuralNode[],
  edges: NeuralEdge[],
  timeSeconds: number,
  avgEnergy: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < edges.length; i += 1) {
    const edge = edges[i];
    if (!edge) continue;

    const a = nodes[edge.a];
    const b = nodes[edge.b];
    if (!a || !b) continue;

    const intensity = Math.max(edge.activity, edge.pulse);
    if (intensity < 0.03) continue;

    const hueA = 290 - a.activity * 70;
    const hueB = 180 + b.activity * 55;

    // Brighter / more visible connections
    const alpha = 0.12 + intensity * 0.42 + avgEnergy * 0.08;
    const lineWidth = 1.25 + intensity * 3.4;

    const midX =
      (a.x + b.x) * 0.5 +
      Math.sin(edge.flowPhase + i * 0.37 + timeSeconds * 0.8) * (6 + intensity * 12);

    const midY =
      (a.y + b.y) * 0.5 +
      Math.cos(edge.flowPhase * 1.2 + i * 0.19 + timeSeconds * 0.7) * (6 + intensity * 12);

    const gradient = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    gradient.addColorStop(0, `hsla(${hueA}, 100%, 74%, ${alpha})`);
    gradient.addColorStop(0.5, `hsla(${220 + intensity * 40}, 100%, 86%, ${alpha * 1.35})`);
    gradient.addColorStop(1, `hsla(${hueB}, 100%, 72%, ${alpha})`);

    ctx.strokeStyle = gradient;
    ctx.lineWidth = lineWidth;
    ctx.shadowBlur = 14 + intensity * 24;
    ctx.shadowColor = `hsla(${220 + intensity * 35}, 100%, 72%, 0.7)`;

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(midX, midY, b.x, b.y);
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawSignalParticles(
  ctx: CanvasRenderingContext2D,
  nodes: NeuralNode[],
  edges: NeuralEdge[],
  signalParticles: SignalParticle[]
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (const particle of signalParticles) {
    const edge = edges[particle.edgeIndex];
    if (!edge) continue;

    const a = nodes[edge.a];
    const b = nodes[edge.b];
    if (!a || !b) continue;

    const t = clamp(particle.t, 0, 1);
    const curveLift = Math.sin(t * Math.PI) * (4 + edge.activity * 10);

    const x = lerp(a.x, b.x, t);
    const y = lerp(a.y, b.y, t) - curveLift * 0.18;

    const alpha = 1 - particle.age / particle.life;
    const hue = 190 + edge.activity * 60 + particle.hueShift;
    const coreRadius = particle.size * (0.8 + edge.activity * 0.9);
    const glowRadius = coreRadius * 3.6;

    const glow = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);
    glow.addColorStop(0, `hsla(${hue}, 100%, 82%, ${alpha * 0.95})`);
    glow.addColorStop(0.35, `hsla(${hue + 20}, 100%, 68%, ${alpha * 0.55})`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, glowRadius, 0, TAU);
    ctx.fill();

    ctx.fillStyle = `hsla(${hue}, 100%, 96%, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, coreRadius, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawSparkParticles(ctx: CanvasRenderingContext2D, sparkParticles: SparkParticle[]): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (const spark of sparkParticles) {
    const glow = ctx.createRadialGradient(spark.x, spark.y, 0, spark.x, spark.y, spark.size * 4);
    glow.addColorStop(0, `hsla(${spark.hue}, 100%, 88%, ${spark.life})`);
    glow.addColorStop(0.4, `hsla(${spark.hue + 18}, 100%, 66%, ${spark.life * 0.5})`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, spark.size * 4, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawNodes(
  ctx: CanvasRenderingContext2D,
  nodes: NeuralNode[],
  timeSeconds: number,
  avgEnergy: number,
  bassEnergy: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!node) continue;

    const pulse = Math.sin(timeSeconds * 3.2 + node.pulsePhase) * 0.5 + 0.5;
    const hue = 300 - node.glow * 120;
    const brightness = 66 + node.glow * 18;
    const alpha = 0.72 + node.glow * 0.26;
    const outerRadius = node.radius * (2.2 + pulse * 0.25 + bassEnergy * 0.12);

    const outerGlow = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, outerRadius);
    outerGlow.addColorStop(0, `hsla(${hue}, 100%, ${brightness}%, ${0.32 + node.glow * 0.24})`);
    outerGlow.addColorStop(0.5, `hsla(${hue - 30}, 100%, ${brightness - 6}%, ${0.08 + avgEnergy * 0.06})`);
    outerGlow.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(node.x, node.y, outerRadius, 0, TAU);
    ctx.fill();

    ctx.shadowBlur = 14 + node.glow * 20;
    ctx.shadowColor = `hsla(${hue - 10}, 100%, 64%, 0.8)`;
    ctx.fillStyle = `hsla(${hue}, 100%, ${brightness}%, ${alpha})`;
    ctx.beginPath();
    ctx.arc(node.x, node.y, node.radius, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = `hsla(${180 + node.glow * 50}, 100%, 86%, ${0.55 + node.glow * 0.3})`;
    ctx.lineWidth = 1 + node.glow * 1.1;
    ctx.beginPath();
    ctx.arc(node.x, node.y, node.radius + 2 + pulse * 1.3, 0, TAU);
    ctx.stroke();

    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

function drawCoreGlow(
  ctx: CanvasRenderingContext2D,
  timeSeconds: number,
  avgEnergy: number,
  bassEnergy: number,
  midEnergy: number
): void {
  const cx = SCENE_WIDTH * 0.5;
  const cy = SCENE_HEIGHT * 0.5;
  const pulse = 1 + bassEnergy * 0.28 + Math.sin(timeSeconds * 2.0) * 0.03;
  const radius = 84 * pulse;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 3.1);
  glow.addColorStop(0, `hsla(${220 + midEnergy * 35}, 100%, 82%, ${0.22 + avgEnergy * 0.18})`);
  glow.addColorStop(0.25, `hsla(${280 + bassEnergy * 25}, 100%, 65%, ${0.14 + bassEnergy * 0.14})`);
  glow.addColorStop(0.6, `hsla(${190 + midEnergy * 30}, 100%, 56%, ${0.05 + avgEnergy * 0.05})`);
  glow.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 3.1, 0, TAU);
  ctx.fill();

  ctx.restore();
}

function drawVignette(ctx: CanvasRenderingContext2D): void {
  const vignette = ctx.createRadialGradient(
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.24,
    SCENE_WIDTH * 0.5,
    SCENE_HEIGHT * 0.5,
    SCENE_WIDTH * 0.76
  );

  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(0.7, 'rgba(0,0,0,0.05)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.42)');

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
}

function makeFrequencyBands(
  frequencyData: Uint8Array,
  count: number,
  timeSeconds: number,
  isPlaying: boolean
): Float32Array {
  const out = new Float32Array(count);

  if (!isPlaying || frequencyData.length === 0) {
    for (let i = 0; i < count; i += 1) {
      out[i] = clamp(0.08 + 0.04 * Math.sin(timeSeconds * 1.6 + i * 0.25), 0, 1);
    }
    return out;
  }

  const step = Math.max(1, Math.floor(frequencyData.length / count));

  for (let i = 0; i < count; i += 1) {
    let sum = 0;
    let peak = 0;
    let samples = 0;

    const start = i * step;
    const end = Math.min(frequencyData.length, start + step);

    for (let j = start; j < end; j += 1) {
      const value = frequencyData[j] ?? 0;
      sum += value;
      peak = Math.max(peak, value);
      samples += 1;
    }

    const avg = samples > 0 ? sum / samples / 255 : 0;
    const pk = peak / 255;
    out[i] = clamp(avg * 0.68 + pk * 0.32, 0, 1);
  }

  return out;
}

function updateBeat(beat: BeatState, frequencyData: Uint8Array, timeMs: number): boolean {
  if (frequencyData.length === 0) {
    beat.intensity *= 0.92;
    return false;
  }

  const bassWindow = Math.min(12, frequencyData.length);
  let bass = 0;
  for (let i = 0; i < bassWindow; i += 1) {
    bass += frequencyData[i] ?? 0;
  }
  bass /= Math.max(1, bassWindow);

  beat.history.push(bass);
  if (beat.history.length > 30) {
    beat.history.shift();
  }

  const avg = average(beat.history);
  beat.threshold = avg * 1.28;

  if (bass > beat.threshold && timeMs - beat.lastBeatMs > 170) {
    beat.lastBeatMs = timeMs;
    beat.intensity = Math.min((bass - beat.threshold) / 95, 1);
    return true;
  }

  beat.intensity *= 0.91;
  return false;
}

function sampleBandGroup(audioBands: Float32Array, bandIndex: number): number {
  const size = audioBands.length;
  if (size === 0) return 0;

  const groupSize = Math.max(1, Math.floor(size / 4));
  const start = bandIndex * groupSize;
  const end = bandIndex === 3 ? size : Math.min(size, start + groupSize);

  let sum = 0;
  let count = 0;
  for (let i = start; i < end; i += 1) {
    sum += audioBands[i] ?? 0;
    count += 1;
  }

  return count > 0 ? sum / count : 0;
}

function average(values: ArrayLike<number>): number {
  if (values.length === 0) return 0;

  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i] ?? 0;
  }
  return sum / values.length;
}

function averageSlice(values: Float32Array, start: number, end: number): number {
  const clampedStart = Math.max(0, start);
  const clampedEnd = Math.min(values.length, end);

  if (clampedEnd <= clampedStart) return 0;

  let sum = 0;
  let count = 0;
  for (let i = clampedStart; i < clampedEnd; i += 1) {
    sum += values[i] ?? 0;
    count += 1;
  }

  return count > 0 ? sum / count : 0;
}

function makeSpark(x: number, y: number, activity: number, beatIntensity: number): SparkParticle {
  const angle = Math.random() * TAU;
  const speed = randomRange(0.6, 2.5) + activity * 2.8 + beatIntensity * 2.4;

  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: randomRange(0.4, 0.95),
    size: randomRange(1.1, 2.8) + activity * 1.4,
    hue: 180 + Math.random() * 120
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export const neuralSynapseVisualizer: VisualizerModule = {
  id: 'neural-synapse',
  name: 'Neural Synapse',
  tags: ['neural', 'brain', 'synapse', 'particles', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new NeuralSynapseVisualizer(canvas)
};
