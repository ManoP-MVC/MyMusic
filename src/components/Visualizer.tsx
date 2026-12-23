import { useEffect, useRef } from 'react';

interface VisualizerProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  barCount?: number;
  className?: string;
}

export function Visualizer({
  analyser,
  isPlaying,
  barCount = 36,
  className = 'w-full h-14',
}: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : new Uint8Array(64);
    let rafId = 0;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.clearRect(0, 0, targetW, targetH);

      if (analyser && isPlaying && !prefersReducedMotion) {
        analyser.getByteFrequencyData(data);
      } else {
        data.fill(0);
      }

      const gap = Math.max(2, Math.floor(3 * dpr));
      const barW = Math.max(2, (targetW - gap * (barCount - 1)) / barCount);
      const centerY = targetH / 2;

      for (let i = 0; i < barCount; i++) {
        // Focus on lower/mid musical frequency bins for balanced motion
        const binIndex = Math.floor(Math.pow(i / barCount, 1.35) * (data.length * 0.65));
        const raw = data[Math.min(binIndex, data.length - 1)] || 0;
        const norm = raw / 255;
        const minH = Math.max(2 * dpr, targetH * 0.06);
        const h = isPlaying && !prefersReducedMotion ? Math.max(minH, norm * targetH * 0.88) : minH;

        const x = i * (barW + gap);
        const y = centerY - h / 2;

        ctx.fillStyle =
          norm > 0.55
            ? 'rgba(229, 169, 60, 0.92)'
            : norm > 0.25
              ? 'rgba(229, 169, 60, 0.62)'
              : 'rgba(242, 240, 235, 0.2)';

        const radius = Math.min(barW / 2, h / 2);
        ctx.beginPath();
        ctx.roundRect(x, y, barW, h, radius);
        ctx.fill();
      }

      if (isPlaying && !prefersReducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [analyser, isPlaying, barCount]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
    />
  );
}
