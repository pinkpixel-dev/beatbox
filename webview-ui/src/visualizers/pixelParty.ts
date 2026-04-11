import type { VisualizerFrame, VisualizerInstance, VisualizerModule } from '../types';

type SpritePattern = number[][];

type ColorMap = Record<number, string>;

const colors = {
  sky: '#5fcde4',
  grass: '#76c442',
  ground: '#8b6f47',
  yellow: '#fbf236',
  pink: '#ff6ac1',
  purple: '#c45aec',
  blue: '#3a86ff',
  red: '#f72585'
};

const spritePatterns: Record<string, SpritePattern> = {
  character1: [
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 2, 2, 2, 2, 2, 2, 0],
    [0, 2, 1, 2, 2, 1, 2, 0],
    [0, 2, 2, 2, 2, 2, 2, 0],
    [0, 0, 3, 3, 3, 3, 0, 0],
    [0, 3, 3, 3, 3, 3, 3, 0],
    [0, 0, 3, 0, 0, 3, 0, 0]
  ],
  character2: [
    [0, 0, 2, 2, 2, 2, 0, 0],
    [0, 2, 2, 2, 2, 2, 2, 0],
    [0, 4, 4, 4, 4, 4, 4, 0],
    [0, 4, 2, 4, 4, 2, 4, 0],
    [0, 4, 4, 4, 4, 4, 4, 0],
    [0, 0, 5, 5, 5, 5, 0, 0],
    [0, 5, 5, 5, 5, 5, 5, 0],
    [0, 0, 5, 0, 0, 5, 0, 0]
  ],
  note: [
    [0, 0, 0, 0, 0, 1, 1, 0],
    [0, 0, 0, 0, 1, 1, 1, 0],
    [0, 0, 0, 1, 1, 0, 1, 0],
    [0, 0, 1, 1, 0, 0, 1, 0],
    [0, 1, 1, 0, 0, 0, 1, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 1, 0, 0]
  ],
  star: [
    [0, 0, 0, 1, 1, 0, 0, 0],
    [0, 0, 0, 1, 1, 0, 0, 0],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 1, 1, 0, 0, 1, 1, 0],
    [1, 1, 0, 0, 0, 0, 1, 1]
  ]
};

class PixelCharacter {
  public baseY: number;
  public scale: number;
  private bouncePhase = Math.random() * Math.PI * 2;
  private readonly bounceSpeed = 0.1 + Math.random() * 0.05;
  private squishFactor = 1;

  public constructor(
    public x: number,
    y: number,
    private readonly pattern: SpritePattern,
    private readonly colorMap: ColorMap,
    scale: number
  ) {
    this.baseY = y;
    this.scale = scale;
  }

  public draw(ctx: CanvasRenderingContext2D, audioLevel: number, bassLevel: number): void {
    this.bouncePhase += this.bounceSpeed * (1 + audioLevel * 2);
    const bounce = Math.sin(this.bouncePhase) * 20 * (1 + bassLevel);
    this.squishFactor = 1 + Math.sin(this.bouncePhase * 2) * 0.15 * (1 + bassLevel);

    ctx.save();
    ctx.translate(this.x, this.baseY + bounce);
    ctx.scale(1 / this.squishFactor, this.squishFactor);

    for (let row = 0; row < this.pattern.length; row += 1) {
      for (let col = 0; col < this.pattern[row].length; col += 1) {
        const pixel = this.pattern[row][col];

        if (pixel === 0) {
          continue;
        }

        ctx.fillStyle = this.colorMap[pixel];
        const px = (col - this.pattern[0].length / 2) * this.scale;
        const py = (row - this.pattern.length / 2) * this.scale;
        ctx.fillRect(px, py, this.scale, this.scale);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px, py, this.scale, this.scale);
      }
    }

    ctx.restore();
  }
}

class MusicNote {
  private readonly vy = -2 - Math.random() * 2;
  private readonly vx = (Math.random() - 0.5) * 2;
  private readonly scale = 3 + Math.random() * 3;
  private life = 1;
  private rotation = (Math.random() - 0.5) * 0.5;
  private readonly rotationSpeed = (Math.random() - 0.5) * 0.1;

  public constructor(
    private x: number,
    private y: number,
    private readonly color: string
  ) {}

  public update(): boolean {
    this.x += this.vx;
    this.y += this.vy;
    this.life -= 0.015;
    this.rotation += this.rotationSpeed;
    return this.life > 0;
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalAlpha = this.life;
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);

    const notePattern = spritePatterns.note;
    for (let row = 0; row < notePattern.length; row += 1) {
      for (let col = 0; col < notePattern[row].length; col += 1) {
        if (notePattern[row][col] === 0) {
          continue;
        }

        ctx.fillStyle = this.color;
        const px = (col - 4) * this.scale;
        const py = (row - 4) * this.scale;
        ctx.fillRect(px, py, this.scale, this.scale);
      }
    }

    ctx.restore();
  }
}

class PixelStar {
  private readonly scale = 2 + Math.random() * 2;
  private life = 1;
  private readonly vx = (Math.random() - 0.5) * 3;
  private vy = -Math.random() * 3 - 1;
  private rotation = 0;
  private readonly rotationSpeed = (Math.random() - 0.5) * 0.2;

  public constructor(
    private x: number,
    private y: number
  ) {}

  public update(): boolean {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += 0.1;
    this.life -= 0.02;
    this.rotation += this.rotationSpeed;
    return this.life > 0;
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalAlpha = this.life;
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);

    const starPattern = spritePatterns.star;
    for (let row = 0; row < starPattern.length; row += 1) {
      for (let col = 0; col < starPattern[row].length; col += 1) {
        if (starPattern[row][col] === 0) {
          continue;
        }

        ctx.fillStyle = colors.yellow;
        const px = (col - 4) * this.scale;
        const py = (row - 4) * this.scale;
        ctx.fillRect(px, py, this.scale, this.scale);
      }
    }

    ctx.restore();
  }
}

class PixelPartyVisualizer implements VisualizerInstance {
  private static readonly SCENE_WIDTH = 1600;
  private static readonly SCENE_HEIGHT = 900;
  private static readonly BASE_SPRITE_SCALE = 10;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private readonly characters: PixelCharacter[] = [];
  private readonly notes: MusicNote[] = [];
  private readonly stars: PixelStar[] = [];
  private frameCount = 0;

  public constructor(private readonly canvas: HTMLCanvasElement) {
    this.seedCharacters();
  }

  public resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    for (const [index, character] of this.characters.entries()) {
      character.scale = PixelPartyVisualizer.BASE_SPRITE_SCALE;
      character.x = (PixelPartyVisualizer.SCENE_WIDTH / 7) * (index + 1);
      character.baseY = PixelPartyVisualizer.SCENE_HEIGHT * 0.56;
    }
  }

  public render(frame: VisualizerFrame): void {
    const { ctx, frequencyData, timeData } = frame;
    this.frameCount += 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = false;

    const avgFrequency = average(frequencyData) / 255;
    const bassLevel = average(frequencyData.subarray(0, 12)) / 255;
    const pulse = average(timeData) / 255;
    const scale = Math.min(
      this.width / PixelPartyVisualizer.SCENE_WIDTH,
      this.height / PixelPartyVisualizer.SCENE_HEIGHT
    );
    const scaledSceneWidth = PixelPartyVisualizer.SCENE_WIDTH * scale;
    const scaledSceneHeight = PixelPartyVisualizer.SCENE_HEIGHT * scale;
    const offsetX = (this.width - scaledSceneWidth) / 2;
    const offsetY = (this.height - scaledSceneHeight) / 2;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, offsetX * this.dpr, offsetY * this.dpr);
    ctx.scale(scale, scale);

    if (frame.isPlaying && bassLevel > 0.58 && this.frameCount % 5 === 0) {
      const randomChar = this.characters[Math.floor(Math.random() * this.characters.length)];
      const palette = [colors.yellow, colors.pink, colors.purple, colors.blue];
      this.notes.push(
        new MusicNote(
          randomChar.x,
          randomChar.baseY - 40,
          palette[Math.floor(Math.random() * palette.length)]
        )
      );
    }

    if (frame.isPlaying && bassLevel > 0.72 && Math.random() > 0.82) {
      this.stars.push(
        new PixelStar(
          Math.random() * PixelPartyVisualizer.SCENE_WIDTH,
          PixelPartyVisualizer.SCENE_HEIGHT * 0.62
        )
      );
    }

    drawPixelScene(ctx, PixelPartyVisualizer.SCENE_WIDTH, PixelPartyVisualizer.SCENE_HEIGHT, pulse);
    drawPixelClouds(
      ctx,
      PixelPartyVisualizer.SCENE_WIDTH,
      PixelPartyVisualizer.SCENE_HEIGHT,
      avgFrequency,
      frame.time
    );

    for (const character of this.characters) {
      character.draw(ctx, avgFrequency, bassLevel);
    }

    for (let index = this.notes.length - 1; index >= 0; index -= 1) {
      const note = this.notes[index];
      if (!note.update()) {
        this.notes.splice(index, 1);
        continue;
      }
      note.draw(ctx);
    }

    for (let index = this.stars.length - 1; index >= 0; index -= 1) {
      const star = this.stars[index];
      if (!star.update()) {
        this.stars.splice(index, 1);
        continue;
      }
      star.draw(ctx);
    }

    drawRetroSpectrum(
      ctx,
      PixelPartyVisualizer.SCENE_WIDTH,
      PixelPartyVisualizer.SCENE_HEIGHT,
      frequencyData
    );
    ctx.restore();
  }

  public dispose(): void {
    this.notes.length = 0;
    this.stars.length = 0;
  }

  private seedCharacters(): void {
    const char1Colors: ColorMap = {
      1: colors.pink,
      2: '#ffcad4',
      3: colors.purple
    };
    const char2Colors: ColorMap = {
      2: colors.blue,
      4: '#a8dadc',
      5: '#1d3557'
    };

    for (let index = 0; index < 6; index += 1) {
      const isType1 = index % 2 === 0;
      this.characters.push(
        new PixelCharacter(
          0,
          0,
          isType1 ? spritePatterns.character1 : spritePatterns.character2,
          isType1 ? char1Colors : char2Colors,
          PixelPartyVisualizer.BASE_SPRITE_SCALE
        )
      );
    }
  }
}

function drawPixelScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pulse: number
): void {
  const skyGradient = ctx.createLinearGradient(0, 0, 0, height * 0.6);
  skyGradient.addColorStop(0, colors.sky);
  skyGradient.addColorStop(1, '#b8e0f6');
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, width, height * 0.6);

  const sunScale = 0.9 + pulse * 0.28;
  ctx.fillStyle = 'rgba(255, 246, 194, 0.85)';
  ctx.beginPath();
  ctx.arc(width * 0.82, height * 0.18, 42 * sunScale, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.grass;
  ctx.fillRect(0, height * 0.6, width, height * 0.1);
  ctx.fillStyle = colors.ground;
  ctx.fillRect(0, height * 0.7, width, height * 0.3);

  ctx.fillStyle = '#6cb537';
  for (let index = 0; index < width; index += 28) {
    const bladeHeight = 6 + ((index / 28) % 3) * 2;
    ctx.fillRect(index, height * 0.585, 4, bladeHeight);
    ctx.fillRect(index + 9, height * 0.59, 4, bladeHeight - 1);
  }
}

function drawPixelClouds(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  audioLevel: number,
  time: number
): void {
  const drift = time * 0.02;
  const unit = Math.max(8, Math.min(width, height) / 18);

  for (let index = 0; index < 5; index += 1) {
    const cloudWidth = unit * 2.4;
    const x = ((drift * 20 + index * unit * 8) % (width + cloudWidth)) - cloudWidth;
    const y = unit + index * unit * 0.9 + Math.sin(drift * 2 + index) * unit * 0.18 * audioLevel;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(x, y, unit * 2.1, unit * 0.42);
    ctx.fillRect(x + unit * 0.42, y - unit * 0.42, unit * 1.3, unit * 0.42);
    ctx.fillRect(x + unit * 0.92, y - unit * 0.84, unit * 0.42, unit * 0.42);
  }
}

function drawRetroSpectrum(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  audioData: Uint8Array
): void {
  const barWidth = 12;
  const barSpacing = 4;
  const numBars = Math.max(1, Math.floor(width / (barWidth + barSpacing)));
  const step = Math.max(1, Math.floor(audioData.length / numBars));

  for (let index = 0; index < numBars; index += 1) {
    const value = audioData[index * step] / 255;
    const barHeight = value * 150;
    const x = index * (barWidth + barSpacing);
    const y = height - barHeight - 18;

    if (value < 0.3) {
      ctx.fillStyle = colors.blue;
    } else if (value < 0.6) {
      ctx.fillStyle = colors.purple;
    } else if (value < 0.8) {
      ctx.fillStyle = colors.pink;
    } else {
      ctx.fillStyle = colors.red;
    }

    ctx.fillRect(x, y, barWidth, barHeight);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, barWidth, barHeight);
  }
}

function average(data: Uint8Array): number {
  if (data.length === 0) {
    return 0;
  }

  let total = 0;
  for (const value of data) {
    total += value;
  }

  return total / data.length;
}

export const pixelPartyVisualizer: VisualizerModule = {
  id: 'pixel-party',
  name: 'Pixel Party',
  tags: ['retro', 'sprite', 'canvas-2d'],
  preferredAspectRatio: 16 / 9,
  create: (canvas) => new PixelPartyVisualizer(canvas)
};
