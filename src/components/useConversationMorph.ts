import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

export interface ElementBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MorphRect {
  left: number;
  top: number;
  width: number;
  height: number;
  borderRadius: string;
  activeCapsule: boolean;
}

export interface ConversationMorphOptions {
  screenWidth: number;
  screenHeight: number;
  getVoiceBox: () => ElementBox | undefined;
  getDialogueBox: () => ElementBox | undefined;
  getVoiceSize?: () => number;
}

export function computeMorphGeometries(
  sw: number,
  sh: number,
  vBox: ElementBox = { x: 42, y: 73, w: 16, h: 9 },
  dBox: ElementBox = { x: 12.2, y: 30.1, w: 75.6, h: 23.2 },
  voiceDiameter?: number
) {
  const vCenterX = (vBox.x + vBox.w / 2) * (sw / 100);
  const vCenterY = (vBox.y + vBox.h / 2) * (sh / 100);
  const orbSize = Math.max(48, voiceDiameter || Math.min((vBox.w * sw) / 100, (vBox.h * sh) / 100, 84));

  const startRect: MorphRect = {
    left: Math.round(vCenterX - orbSize / 2),
    top: Math.round(vCenterY - orbSize / 2),
    width: Math.round(orbSize),
    height: Math.round(orbSize),
    borderRadius: '50%',
    activeCapsule: false,
  };

  const dLeft = Math.round(dBox.x * (sw / 100));
  const dWidth = Math.round(dBox.w * (sw / 100));
  const dBottom = Math.round((dBox.y + dBox.h) * (sh / 100));
  const inputHeight = Math.round(((dBox.h * sh) / 100) * 0.245);
  const dTop = dBottom - inputHeight;

  const endRect: MorphRect = {
    left: dLeft,
    top: dTop,
    width: dWidth,
    height: inputHeight,
    borderRadius: `${Math.round(inputHeight * 0.2)}px`,
    activeCapsule: true,
  };

  return { startRect, endRect, orbSize };
}

export function useConversationMorph(options: ConversationMorphOptions) {
  const [isMorphing, setIsMorphing] = useState(false);
  const [morphPhase, setMorphPhase] = useState<'idle' | 'expanding' | 'collapsing'>('idle');
  const [morphOrbSize, setMorphOrbSize] = useState('80px');
  const [morphContentOpacity, setMorphContentOpacity] = useState(0);
  const [currentRect, setCurrentRect] = useState<MorphRect>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    borderRadius: '50%',
    activeCapsule: false,
  });

  const optionsRef = useRef(options);
  optionsRef.current = options;
  const morphTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const cancelMorph = useCallback(() => {
    if (morphTimerRef.current) {
      clearTimeout(morphTimerRef.current);
      morphTimerRef.current = undefined;
    }
  }, []);

  useEffect(() => cancelMorph, [cancelMorph]);

  const morphStyle = useMemo<CSSProperties>(
    () => ({
      left: `${currentRect.left}px`,
      top: `${currentRect.top}px`,
      width: `${currentRect.width}px`,
      height: `${currentRect.height}px`,
      borderRadius: currentRect.borderRadius,
    }),
    [currentRect]
  );

  const triggerExpand = useCallback(
    (onComplete?: () => void) => {
      cancelMorph();
      const opt = optionsRef.current;
      const sw = opt.screenWidth || 1080;
      const sh = opt.screenHeight || 1920;
      const vBox = opt.getVoiceBox();
      const dBox = opt.getDialogueBox();
      const vSize = opt.getVoiceSize ? opt.getVoiceSize() : undefined;

      const { startRect, endRect, orbSize } = computeMorphGeometries(sw, sh, vBox, dBox, vSize);

      setCurrentRect({ ...startRect });
      setMorphOrbSize(`${Math.round(orbSize * 0.72)}px`);
      setMorphContentOpacity(0);
      setIsMorphing(true);
      setMorphPhase('expanding');

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setCurrentRect({ ...endRect });
          setMorphOrbSize(`${Math.round(endRect.height * 0.7)}px`);
          setMorphContentOpacity(1);

          morphTimerRef.current = setTimeout(() => {
            setIsMorphing(false);
            setMorphPhase('idle');
            onComplete?.();
          }, 400);
        });
      });
    },
    [cancelMorph]
  );

  const triggerCollapse = useCallback(
    (onComplete?: () => void) => {
      cancelMorph();
      const opt = optionsRef.current;
      const sw = opt.screenWidth || 1080;
      const sh = opt.screenHeight || 1920;
      const vBox = opt.getVoiceBox();
      const dBox = opt.getDialogueBox();
      const vSize = opt.getVoiceSize ? opt.getVoiceSize() : undefined;

      const { startRect, endRect } = computeMorphGeometries(sw, sh, vBox, dBox, vSize);

      setCurrentRect({ ...endRect });
      setMorphOrbSize(`${Math.round(endRect.height * 0.7)}px`);
      setMorphContentOpacity(1);
      setIsMorphing(true);
      setMorphPhase('collapsing');

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setMorphContentOpacity(0);
          setCurrentRect({ ...startRect });
          setMorphOrbSize(`${startRect.width * 0.72}px`);

          morphTimerRef.current = setTimeout(() => {
            setIsMorphing(false);
            setMorphPhase('idle');
            onComplete?.();
          }, 400);
        });
      });
    },
    [cancelMorph]
  );

  return {
    isMorphing,
    morphPhase,
    currentRect,
    morphStyle,
    morphOrbSize,
    morphContentOpacity,
    triggerExpand,
    triggerCollapse,
    cancelMorph,
  };
}
