import { useCallback, useEffect, useMemo, useRef, useState, type TransitionEvent } from 'react';
import SceneInteractionPreview, { type SceneConfig } from './components/SceneInteractionPreview';
import { personMediaForMachine } from './components/scenePersonMedia';
import ExhibitionLibrary from './components/ExhibitionLibrary';
import ExhibitionStatusBar from './components/ExhibitionStatusBar';
import './Exhibition.css';

// Keep terminal typography in its native coordinate system; the full scene scales to 1440 × 2560.
const baseScene: SceneConfig = {
  width: 1080,
  height: 1920,
  bgColor: '#e3ecfa',
  bgType: 'IMAGE',
  bgImageUrl: '/scene-presets/blue-tech-hall.png',
  personMedia: personMediaForMachine('DEV-01'),
  logoUrl: '/logos/pinxin-smart.png',
  timezone: '',
  clock: '',
  layers: ['person', 'topbar', 'kingkong-rail', 'dialogue'].map(id => ({ id, label: id })),
  boxes: {
    person: { x: -4, y: -2.8, w: 108, h: 108 },
    topbar: { x: 5, y: 2.2, w: 90, h: 4.2 },
    'kingkong-rail': { x: 5, y: 11.6, w: 11.5, h: 29 },
    dialogue: { x: 9.5, y: 45.7, w: 81, h: 23 },
  },
  buttons: [],
  showKingkong: true,
  showDialogue: true,
  showInput: true,
  showVoiceButton: false,
  voiceTheme: 'mist',
  multimediaUrl: '',
  isImageMedia: false,
  welcome: '',
  question: '请介绍一下数字人展厅。',
  answer: '欢迎来到品信数字人展厅。您可以浏览展区路线、了解数字人产品，或查找感兴趣的展示内容。',
};

const portraitBox = { x: 73.9, y: 10.8, w: 16.5, h: 9.28125 };

export default function Exhibition() {
  const [browsing, setBrowsing] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const [dialogueVisible, setDialogueVisible] = useState(true);
  const [personPhase, setPersonPhase] = useState<'still' | 'fade-out' | 'fade-in'>('still');
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [fullscreenError, setFullscreenError] = useState(false);
  const fullscreenPending = useRef(false);

  const browsingRef = useRef(false);
  const portraitRef = useRef(false);
  const dialogueVisibleRef = useRef(true);
  const personPhaseRef = useRef<'still' | 'fade-out' | 'fade-in'>('still');
  const dialogueHiddenRef = useRef(false);
  const fadeTimerRef = useRef<number | undefined>(undefined);

  const switching =
    personPhase !== 'still' || portrait !== browsing || dialogueVisible === browsing;

  const setPersonPhaseSync = useCallback((phase: 'still' | 'fade-out' | 'fade-in') => {
    window.clearTimeout(fadeTimerRef.current);
    personPhaseRef.current = phase;
    setPersonPhase(phase);
    if (phase !== 'still') {
      fadeTimerRef.current = window.setTimeout(() => {
        finishPersonFadeRef.current();
      }, 220);
    }
  }, []);

  const reconcileMode = useCallback(() => {
    // Don't move the person while the dialogue is still compositing its exit.
    if (browsingRef.current && !dialogueHiddenRef.current) {
      dialogueVisibleRef.current = false;
      setDialogueVisible(false);
      return;
    }
    if (portraitRef.current !== browsingRef.current) {
      if (personPhaseRef.current !== 'fade-out') setPersonPhaseSync('fade-out');
    } else if (personPhaseRef.current === 'fade-out') {
      setPersonPhaseSync('fade-in');
    } else if (personPhaseRef.current === 'still' && !browsingRef.current) {
      dialogueHiddenRef.current = false;
      dialogueVisibleRef.current = true;
      setDialogueVisible(true);
    }
  }, [setPersonPhaseSync]);

  const finishPersonFade = useCallback(() => {
    if (personPhaseRef.current === 'fade-out') {
      portraitRef.current = browsingRef.current;
      setPortrait(browsingRef.current);
      setPersonPhaseSync('fade-in');
    } else {
      setPersonPhaseSync('still');
      reconcileMode();
    }
  }, [setPersonPhaseSync, reconcileMode]);

  const finishPersonFadeRef = useRef(finishPersonFade);
  finishPersonFadeRef.current = finishPersonFade;

  const changeMode = useCallback(
    (next: boolean) => {
      if (browsingRef.current === next) return;
      browsingRef.current = next;
      setBrowsing(next);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setPersonPhaseSync('still');
        portraitRef.current = next;
        setPortrait(next);
        dialogueVisibleRef.current = !next;
        setDialogueVisible(!next);
        dialogueHiddenRef.current = next;
        return;
      }
      reconcileMode();
    },
    [setPersonPhaseSync, reconcileMode]
  );

  const onDialogueHidden = useCallback(() => {
    if (dialogueVisibleRef.current) return;
    dialogueHiddenRef.current = true;
    reconcileMode();
  }, [reconcileMode]);

  const onPersonTransitionEnd = useCallback(
    (event: TransitionEvent<HTMLElement>) => {
      if (
        event.propertyName === 'opacity' &&
        event.target instanceof HTMLElement &&
        event.target.matches('.scene-person-preview') &&
        personPhaseRef.current !== 'still'
      ) {
        finishPersonFade();
      }
    },
    [finishPersonFade]
  );

  const toggleFullscreen = useCallback(async () => {
    if (fullscreenPending.current) return;
    fullscreenPending.current = true;
    setFullscreenError(false);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setFullscreenError(true);
    } finally {
      setFullscreen(Boolean(document.fullscreenElement));
      fullscreenPending.current = false;
    }
  }, []);

  useEffect(() => {
    const syncFullscreen = () => {
      setFullscreen(Boolean(document.fullscreenElement));
      setFullscreenError(false);
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      window.clearTimeout(fadeTimerRef.current);
    };
  }, []);

  const currentScene = useMemo<SceneConfig>(
    () => ({
      ...baseScene,
      boxes: portrait ? { ...baseScene.boxes, person: portraitBox } : baseScene.boxes,
    }),
    [portrait]
  );

  const stateClass = [
    portrait ? 'exhibit-portrait' : '',
    personPhase === 'fade-out' ? 'person-switching' : '',
    switching ? 'exhibit-in-motion' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <SceneInteractionPreview
      standalone
      scene={currentScene}
      contentMode={browsing}
      dialogueVisibility={dialogueVisible ? 'shown' : 'hidden'}
      className={stateClass}
      onDialogueHidden={onDialogueHidden}
      onTransitionEnd={onPersonTransitionEnd}
      navigation={<ExhibitionLibrary onChange={changeMode} />}
      renderTopbar={({ volume, setVolume }) => (
        <ExhibitionStatusBar
          logoUrl={baseScene.logoUrl}
          volume={volume}
          fullscreen={fullscreen}
          fullscreenError={fullscreenError}
          onUpdateVolume={setVolume}
          onToggleFullscreen={() => void toggleFullscreen()}
        />
      )}
    />
  );
}
