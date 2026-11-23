import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { advanceCrystalMotion, createCrystalMotion, type CrystalState } from './crystalMotion';
import './CrystalOrb.css';

export interface CrystalOrbProps {
  size?: string;
  animationDuration?: number;
  state?: CrystalState;
}

export default function CrystalOrb({ size = '96px', animationDuration = 45, state = 'idle' }: CrystalOrbProps) {
  const shellRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);
  const durationRef = useRef(animationDuration);
  stateRef.current = state;
  durationRef.current = animationDuration;

  const orbStyle = useMemo(
    () =>
      ({
        width: size,
        height: size,
        '--crystal-unit': `${Math.max(0.28, (parseFloat(size) || 96) / 100)}px`,
      }) as CSSProperties,
    [size]
  );

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let motion = createCrystalMotion(durationRef.current);
    let lastTimestamp = 0;
    let frame = 0;

    const animate = (timestamp: number) => {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
      lastTimestamp = timestamp;
      motion = advanceCrystalMotion(motion, stateRef.current, durationRef.current, dt);
      const shell = shellRef.current;
      if (shell) {
        shell.style.setProperty('--crystal-angle', `${motion.angle.toFixed(3)}deg`);
        shell.style.setProperty('--crystal-stream-angle', `${motion.streamAngle.toFixed(3)}deg`);
        shell.style.setProperty(
          '--crystal-stream-strength',
          (motion.strength * (0.92 + Math.sin(motion.phase) * 0.08)).toFixed(4)
        );
        shell.style.setProperty('--crystal-stream-softness', `${motion.softness.toFixed(3)}`);
      }
      frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="crystal-orb" style={orbStyle} aria-hidden="true">
      <div className="crystal-halo crystal-halo-northwest" />
      <div className="crystal-halo crystal-halo-southeast" />
      <div ref={shellRef} className="crystal-shell">
        <div className="crystal-flow" />
        <div className="crystal-volume" />
        <div className="crystal-stream crystal-stream-far" />
        <div className="crystal-stream crystal-stream-near" />
        <div className="crystal-light crystal-light-northwest" />
        <div className="crystal-light crystal-light-southeast" />
        <div className="crystal-rim" />
      </div>
    </div>
  );
}
