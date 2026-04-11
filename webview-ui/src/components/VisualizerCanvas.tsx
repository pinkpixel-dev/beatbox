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
  const shellRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const shell = shellRef.current;
    const canvas = canvasRef.current;
    if (!shell || !canvas) {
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
      const { width, height } = shell.getBoundingClientRect();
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
    resizeObserver.observe(shell);
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      instance.dispose();
    };
  }, [analyser, isPlaying, progress, visualizer]);

  return (
    <div ref={shellRef} className="beatbox-canvas-shell">
      <canvas ref={canvasRef} className="beatbox-canvas" />
    </div>
  );
}
