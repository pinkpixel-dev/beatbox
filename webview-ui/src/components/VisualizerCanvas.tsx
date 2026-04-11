import { useEffect, useRef } from 'react';
import type { VisualizerModule } from '../types';

interface VisualizerCanvasProps {
  visualizer: VisualizerModule;
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  progress: number;
}

export function VisualizerCanvas({
  visualizer,
  analyser,
  isPlaying,
  progress
}: VisualizerCanvasProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const frame = frameRef.current;
    const shell = shellRef.current;
    const canvas = canvasRef.current;
    if (!frame || !shell || !canvas) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    const frequencyData = new Uint8Array(analyser?.frequencyBinCount ?? 128);
    const timeData = new Uint8Array(analyser?.frequencyBinCount ?? 128);
    const instance = visualizer.create(canvas);
    let rafId = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const aspectRatio = visualizer.preferredAspectRatio ?? 16 / 9;
      const frameRect = frame.getBoundingClientRect();

      if (frameRect.width <= 0 || frameRect.height <= 0) {
        return;
      }

      let width = frameRect.width;
      let height = width / aspectRatio;

      if (height > frameRect.height) {
        height = frameRect.height;
        width = height * aspectRatio;
      }

      shell.style.width = `${width}px`;
      shell.style.height = `${height}px`;
      instance.resize(width, height, dpr);
    };

    const render = (time: number) => {
      if (analyser) {
        analyser.getByteFrequencyData(frequencyData);
        analyser.getByteTimeDomainData(timeData);
      } else {
        frequencyData.fill(0);
        timeData.fill(128);
      }

      const { width, height } = shell.getBoundingClientRect();
      instance.render({
        ctx,
        canvas,
        frequencyData,
        timeData,
        width,
        height,
        dpr: window.devicePixelRatio || 1,
        time,
        progress,
        isPlaying
      });

      rafId = window.requestAnimationFrame(render);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(frame);
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      instance.dispose();
    };
  }, [analyser, isPlaying, progress, visualizer]);

  return (
    <div ref={frameRef} className="beatbox-canvas-frame">
      <div ref={shellRef} className="beatbox-canvas-shell">
        <canvas ref={canvasRef} className="beatbox-canvas" />
      </div>
    </div>
  );
}
