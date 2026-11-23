import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import './SiriOrb.css';

export interface SiriOrbColors {
  bg?: string;
  c1?: string;
  c2?: string;
  c3?: string;
}

export interface SiriOrbProps {
  size?: string;
  animationDuration?: number;
  colors?: SiriOrbColors;
  className?: string;
  children?: ReactNode;
}

const defaultColors = {
  bg: '#ffffff',
  c1: 'oklch(82% 0.075 350)',
  c2: 'oklch(85% 0.065 200)',
  c3: 'oklch(83% 0.075 280)',
};

export default function SiriOrb({
  size = '96px',
  animationDuration = 20,
  colors,
  className,
  children,
}: SiriOrbProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const durationRef = useRef(animationDuration);
  durationRef.current = animationDuration;

  const styleObject = useMemo(() => {
    const finalColors = { ...defaultColors, ...colors };
    const match = String(size).match(/\d+/);
    const sizeValue = match ? parseInt(match[0], 10) : 96;
    const blurAmount = Math.max(sizeValue * 0.08, 2.5);
    const contrastAmount = Math.max(sizeValue * 0.003, 1.8);
    return {
      width: size,
      height: size,
      '--bg': finalColors.bg,
      '--c1': finalColors.c1,
      '--c2': finalColors.c2,
      '--c3': finalColors.c3,
      '--blur-amount': `${blurAmount}px`,
      '--contrast-amount': contrastAmount,
    } as CSSProperties;
  }, [size, colors]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let currentAngle = 0;
    let currentSpeed = 360 / Math.max(0.1, durationRef.current || 20);
    let lastTimestamp = 0;
    let rafId = 0;

    const updateAngle = (timestamp: number) => {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
      lastTimestamp = timestamp;

      const targetSpeed = 360 / Math.max(0.1, durationRef.current || 20);
      currentSpeed += (targetSpeed - currentSpeed) * Math.min(1, dt * 6);
      currentAngle = (currentAngle + currentSpeed * dt) % 360;

      if (rootRef.current) {
        rootRef.current.style.setProperty('--angle', `${currentAngle.toFixed(2)}deg`);
      }
      rafId = requestAnimationFrame(updateAngle);
    };

    rafId = requestAnimationFrame(updateAngle);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div ref={rootRef} className={className ? `siri-orb ${className}` : 'siri-orb'} style={styleObject}>
      {children}
    </div>
  );
}
