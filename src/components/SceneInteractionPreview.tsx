import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type TransitionEvent,
} from 'react';
import {
  abortableDelay,
  createDemoAdapter,
  createInteractionController,
  type DemoScenario,
  type InteractionState,
} from './interaction/interactionController';
import { createIdleSession } from './interaction/idleSession';
import SceneVoiceButton, { type VoiceState, type VoiceTheme } from './SceneVoiceButton';
import SceneVoiceFeedback from './SceneVoiceFeedback';
import { voiceFeedbackPosition } from './sceneVoiceFeedbackUtils';
import ScenePersonPreview from './ScenePersonPreview';
import type { ScenePersonMedia } from './scenePersonMedia';
import SceneQaCard, { type QaCardState } from './SceneQaCard';
import SceneQaInput, { type SceneQaInputHandle } from './SceneQaInput';
import { useConversationMorph } from './useConversationMorph';
import { defaultKingkongRailBox, groupKingkongOrder } from './sceneKingkong';
import { defaultTopBarBox, groupHeaderOrder } from './sceneHeader';
import { conversationIdleSeconds, defaultConversationOrbBox } from './sceneConversation';
import './SceneInteractionPreview.css';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SceneConfig {
  personMedia?: ScenePersonMedia;
  width: number;
  height: number;
  bgColor: string;
  bgType: string;
  bgImageUrl: string;
  logoUrl: string;
  clock: string;
  dateText?: string;
  timezone: string;
  timeDisplayMode?: 'datetime' | 'time';
  layers: { id: string; label: string }[];
  boxes: Record<string, Box>;
  showVolume?: boolean;
  showRefresh?: boolean;
  buttons: { id: number; label: string; prompt: string; answer?: string; enabled: boolean }[];
  showKingkong: boolean;
  multimediaUrl: string;
  isImageMedia: boolean;
  question: string;
  answer: string;
  welcome: string;
  showBanner?: boolean;
  showLogo?: boolean;
  showTime?: boolean;
  voiceTheme?: VoiceTheme;
  voiceAnimationDuration?: number;
  showDialogue?: boolean;
  showInput?: boolean;
  showVoiceButton?: boolean;
  inputPlaceholder?: string;
  showInterrupt?: boolean;
  interruptLabel?: string;
}

export interface SceneInteractionPreviewProps {
  scene: SceneConfig;
  standalone?: boolean;
  contentMode?: boolean;
  dialogueVisibility?: 'shown' | 'hidden';
  className?: string;
  navigation?: ReactNode;
  renderTopbar?: (args: { volume: number; setVolume: (value: number) => void }) => ReactNode;
  onDialogueHidden?: () => void;
  onTransitionEnd?: (event: TransitionEvent<HTMLElement>) => void;
}

export default function SceneInteractionPreview({
  scene,
  standalone = true,
  contentMode = false,
  dialogueVisibility,
  className,
  navigation,
  renderTopbar,
  onDialogueHidden,
  onTransitionEnd,
}: SceneInteractionPreviewProps) {
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const scenarioRef = useRef<DemoScenario>('normal');

  const [previewVolume, setPreviewVolumeState] = useState(60);
  const setPreviewVolume = useCallback((value: number) => {
    if (Number.isFinite(value)) setPreviewVolumeState(Math.min(100, Math.max(0, value)));
  }, []);

  const [state, setState] = useState<InteractionState>(() => ({
    phase: 'idle',
    transcript: '',
    current: null,
    history: [],
    error: '',
    pendingQuestion: '',
  }));
  const stateRef = useRef(state);
  stateRef.current = state;

  const controllerRef = useRef<ReturnType<typeof createInteractionController> | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = createInteractionController(
      createDemoAdapter(
        () => scenarioRef.current,
        (q?: string) => {
          const match = sceneRef.current.buttons.find(
            b => b.prompt.trim() === q?.trim() || b.label === q?.trim()
          );
          if (match && match.answer?.trim()) return match.answer.trim();
          return sceneRef.current.answer;
        }
      ),
      value => {
        stateRef.current = value;
        setState(value);
      }
    );
  }
  const controller = controllerRef.current;

  const [inputExpanded, setInputExpanded] = useState(Boolean(standalone));
  const inputExpandedRef = useRef(inputExpanded);
  inputExpandedRef.current = inputExpanded;

  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [, setKeyboardHeight] = useState(480);
  const [draft, setDraft] = useState('');
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const qaInputRef = useRef<SceneQaInputHandle>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 1, height: 1 });
  const voiceAutoTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Dialogue show/hide transition matching Vue <Transition name="exhibit-dialog" @after-leave="emit('dialogue-hidden')">
  const shouldShowDialogue = dialogueVisibility ? dialogueVisibility === 'shown' : !contentMode;
  const [dialogueDisplay, setDialogueDisplay] = useState(shouldShowDialogue);
  const [dialoguePhaseClass, setDialoguePhaseClass] = useState('');
  const dialogueTimerRef = useRef<number | undefined>(undefined);
  const prevShouldShowRef = useRef(shouldShowDialogue);
  const onDialogueHiddenRef = useRef(onDialogueHidden);
  onDialogueHiddenRef.current = onDialogueHidden;

  useEffect(() => {
    if (shouldShowDialogue === prevShouldShowRef.current) return;
    prevShouldShowRef.current = shouldShowDialogue;
    window.clearTimeout(dialogueTimerRef.current);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (shouldShowDialogue) {
      setDialogueDisplay(true);
      if (reduce) {
        setDialoguePhaseClass('');
        return;
      }
      setDialoguePhaseClass('exhibit-dialog-enter-active exhibit-dialog-enter-from');
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setDialoguePhaseClass('exhibit-dialog-enter-active');
        });
      });
      dialogueTimerRef.current = window.setTimeout(() => {
        setDialoguePhaseClass('');
      }, 195);
    } else {
      if (reduce) {
        setDialogueDisplay(false);
        setDialoguePhaseClass('');
        onDialogueHiddenRef.current?.();
        return;
      }
      setDialoguePhaseClass('exhibit-dialog-leave-active exhibit-dialog-leave-to');
      dialogueTimerRef.current = window.setTimeout(() => {
        setDialogueDisplay(false);
        setDialoguePhaseClass('');
        onDialogueHiddenRef.current?.();
      }, 195);
    }
  }, [shouldShowDialogue]);

  const previewLayers = useMemo(
    () =>
      groupKingkongOrder(
        groupHeaderOrder([
          ...scene.layers.map(layer => (layer.id === 'input' ? 'dialogue' : layer.id)),
          ...(scene.showVoiceButton !== false &&
          (scene.showVoiceButton ||
            ((scene.showInput ?? true) &&
              scene.layers.some(layer => layer.id === 'dialogue' || layer.id === 'input')))
            ? ['voice']
            : []),
        ])
      )
        .filter((id, idx, arr) => arr.indexOf(id) === idx)
        .map(id => ({ id })),
    [scene.layers, scene.showVoiceButton, scene.showInput]
  );

  const logicalWidth = Math.max(1, scene.width || 1080);
  const logicalHeight = Math.max(1, scene.height || 1920);
  const stageInset = standalone ? 0 : 32;
  const scale = Math.max(
    0.01,
    Math.min((stageSize.width - stageInset) / logicalWidth, (stageSize.height - stageInset) / logicalHeight)
  );

  const hasDialogue = (scene.showDialogue ?? true) && scene.layers.some(layer => layer.id === 'dialogue');
  const displayedTurns = useMemo(
    () => [...state.history, ...(state.current ? [state.current] : [])],
    [state.history, state.current]
  );
  const activeKioskTurn = state.current || displayedTurns[displayedTurns.length - 1] || null;
  const busy = ['recognizing'].includes(state.phase);

  const idleClockRef = useRef<ReturnType<typeof createIdleSession> | null>(null);
  const entryClockRef = useRef<ReturnType<typeof createIdleSession> | null>(null);

  const touchSession = useCallback(() => {
    idleClockRef.current?.touch();
    entryClockRef.current?.touch();
  }, []);

  const resetSession = useCallback(() => {
    qaInputRef.current?.closeKeyboard();
    clearTimeout(voiceAutoTimerRef.current);
    controller.reset();
    setInputExpanded(Boolean(standalone));
    setDraft('');
    touchSession();
  }, [controller, standalone, touchSession]);

  if (!idleClockRef.current) {
    idleClockRef.current = createIdleSession(() => resetSession(), Date.now, conversationIdleSeconds);
  }
  if (!entryClockRef.current) {
    entryClockRef.current = createIdleSession(
      () => {
        setInputExpanded(Boolean(standalone));
        if (['listening', 'recognizing'].includes(stateRef.current.phase)) {
          clearTimeout(voiceAutoTimerRef.current);
          controller.stop();
        }
      },
      Date.now,
      conversationIdleSeconds
    );
  }

  const boxStyle = (id: string): CSSProperties => {
    const original =
      scene.boxes[id] ||
      (id === 'topbar'
        ? defaultTopBarBox
        : id === 'kingkong-rail'
          ? defaultKingkongRailBox
          : id === 'voice'
            ? defaultConversationOrbBox(logicalWidth, logicalHeight)
            : undefined);
    if (!original) return {};
    const top = (original.y * logicalHeight) / 100;
    const height = (original.h * logicalHeight) / 100;
    return {
      left: `${original.x}%`,
      top: `${top}px`,
      width: `${original.w}%`,
      height: `${height}px`,
      zIndex: previewLayers.findIndex(layer => layer.id === id) + 1,
    };
  };

  const kioskVoiceState: VoiceState = useMemo(() => {
    if (!inputExpanded) return 'idle';
    if (['listening', 'recognizing'].includes(state.phase)) return 'listening';
    if (state.phase === 'answering') return 'speaking';
    if (['confirming', 'thinking'].includes(state.phase)) return 'thinking';
    return 'idle';
  }, [inputExpanded, state.phase]);

  const kioskCardState: QaCardState = useMemo(() => {
    if (!inputExpanded) return 'idle';
    if (['listening', 'recognizing'].includes(state.phase)) return 'question';
    if (['confirming', 'thinking'].includes(state.phase)) return 'thinking';
    if (['answering', 'answered'].includes(state.phase) || activeKioskTurn) return 'answer';
    return 'idle';
  }, [inputExpanded, state.phase, activeKioskTurn]);

  const voiceFeedbackAnchor = useMemo(() => {
    if (hasDialogue) return undefined;
    const anchor =
      scene.layers.find(layer => layer.id === 'voice') || scene.layers.find(layer => layer.id === 'input');
    return anchor ? scene.boxes[anchor.id] : undefined;
  }, [hasDialogue, scene.layers, scene.boxes]);

  const voiceFeedbackVisible =
    inputExpanded && !hasDialogue && kioskVoiceState !== 'idle' && Boolean(voiceFeedbackAnchor);
  const voiceFeedbackStyle = useMemo(
    () => (voiceFeedbackAnchor ? voiceFeedbackPosition(voiceFeedbackAnchor) : {}),
    [voiceFeedbackAnchor]
  );

  const inputKioskOrbSize = useMemo(() => {
    const boxH = scene.boxes['dialogue']?.h || 23.2;
    return `${Math.max(18, Math.round(logicalHeight * (boxH / 100) * 0.245 * 0.7))}px`;
  }, [scene.boxes, logicalHeight]);

  const voiceKioskSize = useMemo(() => {
    const box = scene.boxes.voice || defaultConversationOrbBox(logicalWidth, logicalHeight);
    return `${Math.min(logicalWidth * box.w, logicalHeight * box.h) / 100}px`;
  }, [scene.boxes.voice, logicalWidth, logicalHeight]);

  const {
    isMorphing,
    currentRect: morphRect,
    morphStyle,
    morphOrbSize,
    morphContentOpacity,
    triggerExpand: morphTriggerExpand,
  } = useConversationMorph({
    screenWidth: logicalWidth,
    screenHeight: logicalHeight,
    getVoiceBox: () => sceneRef.current.boxes.voice || defaultConversationOrbBox(logicalWidth, logicalHeight),
    getDialogueBox: () => sceneRef.current.boxes.dialogue || { x: 12.2, y: 30.1, w: 75.6, h: 23.2 },
    getVoiceSize: () => parseFloat(voiceKioskSize) || 84,
  });

  useEffect(() => {
    if (!contentMode) return;
    qaInputRef.current?.closeKeyboard();
    clearTimeout(voiceAutoTimerRef.current);
    controller.stop();
  }, [contentMode, controller]);

  const finishVoiceRecognition = async (fallbackQuestion?: string) => {
    clearTimeout(voiceAutoTimerRef.current);
    const q = fallbackQuestion || sceneRef.current.question || '介绍一下企业文化';
    await controller.finishListening(q, signal => abortableDelay(2800, signal));
    if (stateRef.current.phase !== 'confirming') return;
    const text = stateRef.current.transcript.trim();
    if (text) void controller.submit(text);
  };

  const handleKeyboardChange = useCallback(
    (open: boolean) => {
      setKeyboardOpen(open);
      if (open) {
        clearTimeout(voiceAutoTimerRef.current);
        if (['listening', 'recognizing'].includes(stateRef.current.phase)) controller.stop();
      }
      touchSession();
    },
    [controller, touchSession]
  );

  const handleVoiceButtonClick = () => {
    qaInputRef.current?.closeKeyboard();
    if (!inputExpandedRef.current) {
      setInputExpanded(true);
      morphTriggerExpand();
    }
    touchSession();
    if (['thinking', 'answering'].includes(stateRef.current.phase)) {
      clearTimeout(voiceAutoTimerRef.current);
      controller.stop();
      return;
    }
    if (['listening', 'recognizing'].includes(stateRef.current.phase)) {
      void finishVoiceRecognition();
      return;
    }
    clearTimeout(voiceAutoTimerRef.current);
    const ok = controller.beginListening(scenarioRef.current === 'microphone');
    if (ok) {
      voiceAutoTimerRef.current = setTimeout(() => {
        if (stateRef.current.phase === 'listening') void finishVoiceRecognition();
      }, 3800);
    }
  };

  const ask = (question: string) => {
    const text = question.trim();
    if (!text) return;
    if (!inputExpandedRef.current) {
      setInputExpanded(true);
      morphTriggerExpand();
    }
    if (stateRef.current.phase === 'thinking' && stateRef.current.current?.question === text) return;
    qaInputRef.current?.closeKeyboard();
    clearTimeout(voiceAutoTimerRef.current);
    if (['thinking', 'answering', 'listening', 'recognizing'].includes(stateRef.current.phase)) {
      controller.stop();
    }
    touchSession();
    void controller.submit(text);
  };

  const sendKioskDraft = () => {
    if (draftRef.current.trim() && !busy) {
      ask(draftRef.current);
      setDraft('');
    }
  };

  useEffect(() => {
    if (['thinking', 'answering', 'recognizing', 'listening'].includes(state.phase)) {
      idleClockRef.current?.touch();
    }
  }, [state.phase, state.current?.answer]);

  useEffect(() => {
    touchSession();
  }, [draft, touchSession]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height });
      }
    });
    observer.observe(stage);
    const rect = stage.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setStageSize({ width: rect.width, height: rect.height });
    }
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const cancelVoice = () => {
      if (stateRef.current.phase === 'listening') {
        clearTimeout(voiceAutoTimerRef.current);
        controller.stop();
      }
    };
    const cancelHiddenVoice = () => {
      if (document.hidden) cancelVoice();
    };
    window.addEventListener('blur', cancelVoice);
    document.addEventListener('visibilitychange', cancelHiddenVoice);

    const idleTimer = setInterval(() => {
      const s = stateRef.current;
      const isProcessing = ['thinking', 'answering', 'listening', 'recognizing'].includes(s.phase);
      const hasSession = Boolean(inputExpandedRef.current || s.current || draftRef.current || s.transcript || s.phase !== 'idle');
      if (!standalone) entryClockRef.current?.tick(inputExpandedRef.current, isProcessing);
      idleClockRef.current?.tick(hasSession, isProcessing);
    }, 250);

    return () => {
      window.clearTimeout(dialogueTimerRef.current);
      clearTimeout(voiceAutoTimerRef.current);
      controller.dispose();
      clearInterval(idleTimer);
      window.removeEventListener('blur', cancelVoice);
      document.removeEventListener('visibilitychange', cancelHiddenVoice);
    };
  }, [controller, standalone]);

  return (
    <main
      className={className ? `exhibition-page ${className}` : 'exhibition-page'}
      onTransitionEnd={onTransitionEnd}
    >
      <div className="kiosk-preview-page">
        <div ref={stageRef} className="kiosk-preview-stage">
          <div
            className="kiosk-screen-frame"
            style={{ width: `${logicalWidth * scale}px`, height: `${logicalHeight * scale}px` }}
          >
            <section
              data-scene-presentation
              className="kiosk-screen"
              aria-label={standalone ? '数字人展厅' : '数字人大屏交互演示'}
              style={{
                width: `${logicalWidth}px`,
                height: `${logicalHeight}px`,
                transform: `scale(${scale})`,
              }}
              onPointerDown={touchSession}
              onKeyDown={touchSession}
              onWheel={touchSession}
            >
              <div
                className="kiosk-backdrop"
                style={{
                  backgroundColor: scene.bgColor,
                  backgroundImage: scene.bgType === 'IMAGE' ? `url(${scene.bgImageUrl})` : undefined,
                }}
              />

              {previewLayers.map(layer => {
                if (layer.id === 'person') {
                  return (
                    <ScenePersonPreview
                      key={scene.personMedia?.id || 'original-person'}
                      media={scene.personMedia}
                      className="kiosk-scene-object kiosk-art"
                      style={boxStyle(layer.id)}
                      speaking={!contentMode && state.phase === 'answering'}
                    />
                  );
                }

                if (layer.id === 'topbar' && renderTopbar) {
                  return (
                    <div
                      key={layer.id}
                      className="kiosk-scene-object"
                      style={{ ...boxStyle(layer.id), zIndex: 12 }}
                    >
                      {renderTopbar({ volume: previewVolume, setVolume: setPreviewVolume })}
                    </div>
                  );
                }

                if (layer.id === 'kingkong-rail' && navigation) {
                  return <div key={layer.id} style={{ display: 'contents' }}>{navigation}</div>;
                }

                if (layer.id === 'voice' && (!inputExpanded || !(scene.showInput ?? true)) && !isMorphing) {
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      className="kiosk-scene-object kiosk-conversation-orb"
                      style={boxStyle(layer.id)}
                      aria-label="点击开启语音对话"
                      aria-expanded={inputExpanded}
                      disabled={busy}
                      onClick={handleVoiceButtonClick}
                    >
                      <SceneVoiceButton
                        theme={scene.voiceTheme || 'crystal'}
                        size={voiceKioskSize}
                        animationDuration={scene.voiceAnimationDuration || 45}
                        state={!inputExpanded ? 'idle' : kioskVoiceState}
                        interactive={false}
                      />
                    </button>
                  );
                }

                if (layer.id === 'media' && scene.multimediaUrl) {
                  return scene.isImageMedia ? (
                    <img
                      key={layer.id}
                      className={`kiosk-scene-object kiosk-art rounded-[4px] object-cover${scene.multimediaUrl.includes('/elder-2/') ? ' elder2-multimedia' : ''}`}
                      style={boxStyle(layer.id)}
                      src={scene.multimediaUrl}
                      alt="多媒体"
                    />
                  ) : (
                    <video
                      key={layer.id}
                      className="kiosk-scene-object rounded-[4px] object-cover"
                      style={boxStyle(layer.id)}
                      src={scene.multimediaUrl}
                      autoPlay
                      muted
                      loop
                      playsInline
                      controls
                    />
                  );
                }

                if (layer.id === 'dialogue') {
                  const inertProps = contentMode || dialogueVisibility === 'hidden' ? { inert: true } : {};
                  return (
                    <div
                      key={layer.id}
                      className={`kiosk-scene-object kiosk-qa-composite${dialoguePhaseClass ? ` ${dialoguePhaseClass}` : ''}`}
                      style={{
                        ...boxStyle(layer.id),
                        display: dialogueDisplay ? undefined : 'none',
                      }}
                      {...inertProps}
                    >
                      {(scene.showDialogue ?? true) &&
                        !voiceFeedbackVisible &&
                        (!keyboardOpen || Boolean(activeKioskTurn)) && (
                          <SceneQaCard
                            state={kioskCardState}
                            listeningText={state.transcript}
                            question={
                              activeKioskTurn?.question || scene.question || '请给我一直说人工智能四个字'
                            }
                            answer={
                              activeKioskTurn
                                ? activeKioskTurn.answer ||
                                  (activeKioskTurn.id !== state.current?.id ? '本次回答未完成' : '')
                                : scene.answer || ''
                            }
                            history={displayedTurns}
                            clamp={!activeKioskTurn}
                            visibleAnswerLines={standalone ? 3.5 : undefined}
                            finished={state.phase === 'answered'}
                          />
                        )}
                      {(scene.showInput ?? true) && inputExpanded && (
                        <div
                          className="kiosk-qa-composite-input pointer-events-auto"
                          style={{ opacity: isMorphing ? 0 : 1, transition: 'opacity 0.15s ease' }}
                        >
                          <SceneQaInput
                            ref={qaInputRef}
                            modelValue={draft}
                            editable
                            placeholder={scene.inputPlaceholder || '点击左侧，开启对话交流'}
                            disabled={busy}
                            phrases={scene.buttons.map(item => item.label)}
                            stoppable={['thinking', 'answering'].includes(state.phase)}
                            onUpdateModelValue={setDraft}
                            onKeyboardChange={handleKeyboardChange}
                            onKeyboardHeight={setKeyboardHeight}
                            onActivity={touchSession}
                            onStop={() => controller.stop()}
                            onSubmit={sendKioskDraft}
                            orb={
                              <button
                                type="button"
                                className="kiosk-input-voice-orb"
                                style={{ width: inputKioskOrbSize, height: inputKioskOrbSize }}
                                aria-label="点击开启语音对话"
                                disabled={busy}
                                onClick={e => {
                                  e.stopPropagation();
                                  handleVoiceButtonClick();
                                }}
                              >
                                <SceneVoiceButton
                                  theme={scene.voiceTheme || 'crystal'}
                                  size={inputKioskOrbSize}
                                  animationDuration={scene.voiceAnimationDuration || 45}
                                  state={kioskVoiceState}
                                  interactive={false}
                                />
                              </button>
                            }
                          />
                        </div>
                      )}
                    </div>
                  );
                }

                return null;
              })}

              {voiceFeedbackVisible && !contentMode && (
                <SceneVoiceFeedback
                  state={kioskVoiceState}
                  question={state.current?.question || scene.question || '请给我一直说人工智能四个字'}
                  answer={state.current?.answer || ''}
                  scale={1}
                  style={voiceFeedbackStyle}
                />
              )}

              {isMorphing && !contentMode && (
                <div
                  className={`scene-conversation-morph-pill${morphRect.activeCapsule ? ' is-active-capsule' : ''}`}
                  style={morphStyle}
                >
                  <div className="scene-morph-orb-slot" style={{ width: morphOrbSize, height: morphOrbSize }}>
                    <SceneVoiceButton
                      theme={scene.voiceTheme || 'crystal'}
                      size={morphOrbSize}
                      animationDuration={scene.voiceAnimationDuration || 45}
                      state={kioskVoiceState}
                      interactive={false}
                    />
                  </div>
                  <div className="scene-morph-content" style={{ opacity: morphContentOpacity }}>
                    <span className="scene-morph-placeholder">
                      {scene.inputPlaceholder || '点击左侧，开启对话交流'}
                    </span>
                    <div className="scene-morph-action">
                      <svg className="scene-morph-icon" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                        <rect x="6" y="10" width="36" height="28" rx="2" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
                        <g fill="currentColor">
                          <rect x="10" y="16" width="4" height="4" />
                          <rect x="18" y="16" width="4" height="4" />
                          <rect x="26" y="16" width="4" height="4" />
                          <rect x="34" y="16" width="4" height="4" />
                          <rect x="10" y="23" width="4" height="4" />
                          <rect x="18" y="23" width="4" height="4" />
                          <rect x="26" y="23" width="4" height="4" />
                          <rect x="34" y="23" width="4" height="4" />
                          <rect x="16" y="30" width="16" height="4" />
                        </g>
                      </svg>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
