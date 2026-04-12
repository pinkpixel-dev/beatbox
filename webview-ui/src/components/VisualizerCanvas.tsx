import { useEffect, useRef, useState } from 'react';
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
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    setRenderError(null);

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
    let instance;

    try {
      instance = visualizer.create(canvas);
    } catch (error) {
      setRenderError(
        error instanceof Error
          ? error.message
          : `${visualizer.name} could not initialize in the BeatBox canvas runtime.`
      );
      return;
    }

    let rafId = 0;
    let isStopped = false;

    const resize = () => {
      if (isStopped) {
        return;
      }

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

      try {
        instance.resize(width, height, dpr);
      } catch (error) {
        isStopped = true;
        setRenderError(
          error instanceof Error
            ? error.message
            : `${visualizer.name} could not respond to a BeatBox resize event.`
        );
      }
    };

    const render = (time: number) => {
      if (isStopped) {
        return;
      }

      if (analyser) {
        analyser.getByteFrequencyData(frequencyData);
        analyser.getByteTimeDomainData(timeData);
      } else {
        frequencyData.fill(0);
        timeData.fill(128);
      }

      const { width, height } = shell.getBoundingClientRect();

      try {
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
      } catch (error) {
        isStopped = true;
        setRenderError(
          error instanceof Error
            ? error.message
            : `${visualizer.name} encountered a BeatBox render failure.`
        );
        return;
      }

      rafId = window.requestAnimationFrame(render);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(frame);
    rafId = window.requestAnimationFrame(render);

    return () => {
      isStopped = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      instance.dispose();
    };
  }, [analyser, isPlaying, progress, visualizer]);

  return (
    <div ref={frameRef} className="beatbox-canvas-frame">
      <div ref={shellRef} className="beatbox-canvas-shell">
        <canvas ref={canvasRef} className="beatbox-canvas" />
        {renderError ? (
          <div className="beatbox-visualizer-fallback">
            <strong>{visualizer.name} hit a renderer error</strong>
            <span>{renderError}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
