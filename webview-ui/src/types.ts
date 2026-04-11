export interface PlaylistTrack {
  id: string;
  file: File;
  name: string;
  sizeLabel: string;
  objectUrl: string;
}

export interface VisualizerFrame {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  frequencyData: Uint8Array;
  timeData: Uint8Array;
  width: number;
  height: number;
  dpr: number;
  time: number;
  progress: number;
  isPlaying: boolean;
}

export interface VisualizerModule {
  id: string;
  name: string;
  tags: string[];
  preferredAspectRatio?: number;
  create: (canvas: HTMLCanvasElement) => VisualizerInstance;
}

export interface VisualizerInstance {
  resize: (width: number, height: number, dpr: number) => void;
  render: (frame: VisualizerFrame) => void;
  dispose: () => void;
}
