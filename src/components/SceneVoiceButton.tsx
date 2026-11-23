import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import SiriOrb from './SiriOrb';
import CrystalOrb from './CrystalOrb';
import './SceneVoiceButton.css';

export type VoiceState = 'idle' | 'listening' | 'speaking' | 'thinking';
export type VoiceTheme = 'siri' | 'deepblue' | 'aurora' | 'sunset' | 'cyberpunk' | 'mist' | 'crystal';

export interface VoiceThemeConfig {
  bg?: string;
  c1: string;
  c2: string;
  c3: string;
}

const themePresets: Record<VoiceTheme, VoiceThemeConfig> = {
  crystal: { bg: '#7796C3', c1: '#8CB9E6', c2: '#C5EDF6', c3: '#ADA9DC' },
  mist: { bg: '#F7F9FC', c1: '#6CA0D8', c2: 'oklch(83% 0.025 230)', c3: 'oklch(76% 0.032 280)' },
  siri: { bg: '#ffffff', c1: 'oklch(82% 0.075 350)', c2: 'oklch(85% 0.065 200)', c3: 'oklch(83% 0.075 280)' },
  deepblue: { bg: '#ffffff', c1: 'oklch(77% 0.14 245)', c2: 'oklch(86% 0.11 210)', c3: 'oklch(80% 0.12 270)' },
  aurora: { bg: '#ffffff', c1: 'oklch(83% 0.13 150)', c2: 'oklch(87% 0.11 185)', c3: 'oklch(83% 0.12 280)' },
  sunset: { bg: '#ffffff', c1: 'oklch(81% 0.15 25)', c2: 'oklch(86% 0.13 65)', c3: 'oklch(80% 0.14 340)' },
  cyberpunk: { bg: '#ffffff', c1: 'oklch(81% 0.17 330)', c2: 'oklch(85% 0.14 190)', c3: 'oklch(88% 0.15 95)' },
};

export interface SceneVoiceButtonProps {
  size?: string;
  animationDuration?: number;
  theme?: VoiceTheme;
  customColors?: VoiceThemeConfig;
  state?: VoiceState;
  interactive?: boolean;
  className?: string;
  audioEnergy?: number;
  audioPitch?: number;
  onStateChange?: (state: VoiceState) => void;
  onStartListening?: () => void;
  onStopListening?: () => void;
  onInterrupt?: () => void;
  onClick?: (state: VoiceState) => void;
}

export default function SceneVoiceButton({
  size = '96px',
  animationDuration = 45,
  theme = 'siri',
  customColors,
  state = 'idle',
  interactive = true,
  className,
  audioEnergy,
  audioPitch,
  onStateChange,
  onStartListening,
  onStopListening,
  onInterrupt,
  onClick,
}: SceneVoiceButtonProps) {
  const [internalState, setInternalState] = useState<VoiceState>(state);

  useEffect(() => {
    if (state) setInternalState(state);
  }, [state]);

  const stateRef = useRef(internalState);
  const audioEnergyRef = useRef(audioEnergy);
  const audioPitchRef = useRef(audioPitch);
  stateRef.current = internalState;
  audioEnergyRef.current = audioEnergy;
  audioPitchRef.current = audioPitch;

  const orbWrapperRef = useRef<HTMLDivElement>(null);

  const activeColors = useMemo(() => {
    if (customColors?.c1) return customColors;
    return themePresets[theme] || themePresets.siri;
  }, [customColors, theme]);

  const themeStyles = useMemo(
    () =>
      ({
        '--voice-wave-1': activeColors.c1,
        '--voice-wave-2': activeColors.c2,
        '--voice-wave-3': activeColors.c3,
      }) as CSSProperties,
    [activeColors]
  );

  const activeDuration = useMemo(() => {
    if (internalState === 'speaking') return 3.5;
    if (internalState === 'thinking') return 2.0;
    if (internalState === 'listening') return 7.5;
    return animationDuration ?? 45;
  }, [internalState, animationDuration]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let currentBaseScale = 1.0;
    let currentBreathIn = 0;
    let currentBreathOut = 0;
    let currentJitterAmp = 0;
    let breathTime = 0;
    let lastTimestamp = 0;
    let rafId = 0;

    const animateWrapper = (timestamp: number) => {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
      lastTimestamp = timestamp;

      const targetScale = 1.0;
      let targetBreathIn = 0;
      let targetBreathOut = 0;
      let targetJitter = 0;
      let breathSpeed = 2.8;

      const energy = audioEnergyRef.current;
      const hasAudioTrack = energy !== undefined && energy > 0.005;
      const audioAmp = hasAudioTrack ? Math.min(1, Math.max(0, energy!)) : 0;
      const audioPitchVal = audioPitchRef.current ?? 0.5;
      const pitchFactor = 0.85 + audioPitchVal * 0.3;

      if (stateRef.current === 'listening') {
        targetBreathIn = hasAudioTrack ? (0.04 + 0.1 * audioAmp) * pitchFactor : 0.08;
        targetJitter = hasAudioTrack ? 0.2 + 0.45 * audioAmp : 0.45;
        breathSpeed = hasAudioTrack ? 3.2 + 1.8 * audioPitchVal : 3.6;
      } else if (stateRef.current === 'thinking') {
        targetBreathIn = 0;
        targetBreathOut = 0;
        targetJitter = 0;
      } else if (stateRef.current === 'speaking') {
        targetBreathOut = hasAudioTrack ? (0.04 + 0.12 * audioAmp) * pitchFactor : 0.085;
        targetJitter = 0;
        breathSpeed = hasAudioTrack ? 2.4 + 1.4 * audioPitchVal : 2.6;
      }

      currentBaseScale += (targetScale - currentBaseScale) * Math.min(1, dt * 7);
      currentBreathIn += (targetBreathIn - currentBreathIn) * Math.min(1, dt * 6);
      currentBreathOut += (targetBreathOut - currentBreathOut) * Math.min(1, dt * 6);
      currentJitterAmp += (targetJitter - currentJitterAmp) * Math.min(1, dt * 8);

      breathTime += breathSpeed * dt;

      const inwardOffset = currentBreathIn * (0.5 + 0.5 * Math.sin(breathTime));
      const outwardOffset = currentBreathOut * (0.5 + 0.5 * Math.sin(breathTime));

      let jx = 0;
      let jy = 0;
      if (currentJitterAmp > 0.01) {
        jx = Math.sin(breathTime * 7.1) * currentJitterAmp;
        jy = Math.cos(breathTime * 5.7) * currentJitterAmp;
      }

      const finalScale = currentBaseScale - inwardOffset + outwardOffset;
      if (orbWrapperRef.current) {
        orbWrapperRef.current.style.transform = `scale(${finalScale.toFixed(4)}) translate(${jx.toFixed(2)}px, ${jy.toFixed(2)}px)`;
      }
      rafId = requestAnimationFrame(animateWrapper);
    };

    rafId = requestAnimationFrame(animateWrapper);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleClick = () => {
    if (!interactive) return;
    if (internalState === 'idle') {
      setInternalState('listening');
      onStateChange?.('listening');
      onStartListening?.();
      onClick?.('listening');
    } else if (internalState === 'listening') {
      setInternalState('thinking');
      onStateChange?.('thinking');
      onStopListening?.();
      onClick?.('thinking');
    } else if (internalState === 'thinking') {
      setInternalState('speaking');
      onStateChange?.('speaking');
      onClick?.('speaking');
    } else if (internalState === 'speaking') {
      setInternalState('idle');
      onStateChange?.('idle');
      onInterrupt?.();
      onClick?.('idle');
    } else {
      setInternalState('idle');
      onStateChange?.('idle');
      onClick?.('idle');
    }
  };

  const containerClass = [
    'scene-voice-button-container group select-none flex items-center justify-center',
    className || '',
    `state-${internalState}`,
    interactive ? 'cursor-pointer' : 'pointer-events-none',
    theme === 'crystal' ? 'is-crystal' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div data-scene-presentation className={containerClass} style={themeStyles} onClick={handleClick}>
      <div className="relative flex items-center justify-center rounded-full">
        <div ref={orbWrapperRef} className="voice-orb-wrapper">
          {theme === 'crystal' ? (
            <CrystalOrb size={size} animationDuration={activeDuration} state={internalState} />
          ) : (
            <SiriOrb size={size} animationDuration={activeDuration} colors={activeColors} />
          )}
        </div>
      </div>
    </div>
  );
}
