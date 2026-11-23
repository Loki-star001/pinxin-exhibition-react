import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import './SceneQaCard.css';

export type QaCardState = 'idle' | 'question' | 'thinking' | 'answer';
export interface QaHistoryTurn {
  id?: number | string;
  question: string;
  answer: string;
}

export interface SceneQaCardProps {
  state?: QaCardState;
  question?: string;
  listeningText?: string;
  answer?: string;
  history?: QaHistoryTurn[];
  muted?: boolean;
  clamp?: boolean;
  forceVisible?: boolean;
  finished?: boolean;
  appearanceOnly?: boolean;
  visibleAnswerLines?: number;
  children?: ReactNode;
  onPhaseChange?: (phase: 'thinking' | 'answering' | 'answered') => void;
  onFinish?: () => void;
  onQuestionComplete?: () => void;
}

interface ScrollMetrics {
  visible: boolean;
  thumbH: number;
  thumbTop: number;
}

function calcScrollMetrics(el: HTMLElement | null): ScrollMetrics {
  if (!el) return { visible: false, thumbH: 36, thumbTop: 0 };
  const { scrollHeight, clientHeight, scrollTop } = el;
  if (scrollHeight <= clientHeight + 2) {
    return { visible: false, thumbH: 100, thumbTop: 0 };
  }
  const ratio = clientHeight / scrollHeight;
  const thumbH = Math.max(24, Math.min(82, ratio * 100));
  const maxScroll = Math.max(1, scrollHeight - clientHeight);
  const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
  return { visible: true, thumbH, thumbTop: progress * (100 - thumbH) };
}

export default function SceneQaCard({
  state = 'answer',
  question = '',
  listeningText = '',
  answer = '',
  history = [],
  muted = false,
  clamp = true,
  forceVisible = false,
  finished,
  appearanceOnly = false,
  visibleAnswerLines,
  children,
  onPhaseChange,
  onFinish,
  onQuestionComplete,
}: SceneQaCardProps) {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isDraggingScroll, setIsDraggingScroll] = useState(false);
  const answerRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<HTMLDivElement>(null);

  const [answerScroll, setAnswerScroll] = useState<ScrollMetrics>({ visible: false, thumbH: 36, thumbTop: 0 });
  const [historyScroll, setHistoryScroll] = useState<ScrollMetrics>({ visible: false, thumbH: 36, thumbTop: 0 });

  const [lastActiveState, setLastActiveState] = useState<Exclude<QaCardState, 'idle'>>(
    state === 'idle' ? 'answer' : state
  );
  const activeState: Exclude<QaCardState, 'idle'> = state === 'idle' ? lastActiveState : state;

  const [isInternalThinking, setIsInternalThinking] = useState(false);
  const [isAnswerComplete, setIsAnswerComplete] = useState(Boolean(finished));
  const [streamedQuestion, setStreamedQuestion] = useState('');
  const [isQuestionSpoken, setIsQuestionSpoken] = useState(false);
  const [streamedAnswer, setStreamedAnswer] = useState(answer);

  const thinkingDelayTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const questionDelayTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const questionStreamTimerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const answerStreamTimerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const prevStateRef = useRef<QaCardState | undefined>(undefined);

  const callbacksRef = useRef({ onPhaseChange, onFinish, onQuestionComplete });
  callbacksRef.current = { onPhaseChange, onFinish, onQuestionComplete };

  const updateAnswerScroll = useCallback(() => {
    setAnswerScroll(calcScrollMetrics(answerRef.current));
  }, []);

  const updateHistoryScroll = useCallback(() => {
    setHistoryScroll(calcScrollMetrics(historyRef.current));
  }, []);

  const syncAllScrolls = useCallback(() => {
    updateAnswerScroll();
    updateHistoryScroll();
  }, [updateAnswerScroll, updateHistoryScroll]);

  const stopThinkingTimer = () => {
    if (thinkingDelayTimerRef.current) {
      clearTimeout(thinkingDelayTimerRef.current);
      thinkingDelayTimerRef.current = undefined;
    }
  };

  const stopQuestionTimers = () => {
    if (questionDelayTimerRef.current) {
      clearTimeout(questionDelayTimerRef.current);
      questionDelayTimerRef.current = undefined;
    }
    if (questionStreamTimerRef.current) {
      clearInterval(questionStreamTimerRef.current);
      questionStreamTimerRef.current = undefined;
    }
  };

  const stopAnswerStream = () => {
    if (answerStreamTimerRef.current) {
      clearInterval(answerStreamTimerRef.current);
      answerStreamTimerRef.current = undefined;
    }
  };

  const scrollAnswerToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      if (answerRef.current) {
        answerRef.current.scrollTop = answerRef.current.scrollHeight;
        updateAnswerScroll();
      }
    });
  }, [updateAnswerScroll]);

  const startQuestionSpeech = useCallback(
    (fullQuestion: string) => {
      stopQuestionTimers();
      setIsQuestionSpoken(false);
      setStreamedQuestion('');
      if (appearanceOnly) return;
      const target = (fullQuestion || '请给我一直说人工智能四个字').trim();
      const chars = Array.from(target);
      if (!chars.length) return;
      questionDelayTimerRef.current = setTimeout(() => {
        setIsQuestionSpoken(true);
        let idx = 1;
        setStreamedQuestion(chars.slice(0, idx).join(''));
        questionStreamTimerRef.current = setInterval(() => {
          idx = Math.min(chars.length, idx + 1);
          setStreamedQuestion(chars.slice(0, idx).join(''));
          if (idx >= chars.length && questionStreamTimerRef.current) {
            clearInterval(questionStreamTimerRef.current);
            questionStreamTimerRef.current = undefined;
            questionDelayTimerRef.current = setTimeout(() => callbacksRef.current.onQuestionComplete?.(), 2800);
          }
        }, 65);
      }, 650);
    },
    [appearanceOnly]
  );

  const startAnswerStream = useCallback(
    (fullText: string) => {
      stopAnswerStream();
      const chars = Array.from(fullText || '');
      if (!clamp || chars.length === 0) {
        setStreamedAnswer(fullText);
        setIsAnswerComplete(true);
        callbacksRef.current.onPhaseChange?.('answered');
        callbacksRef.current.onFinish?.();
        requestAnimationFrame(updateAnswerScroll);
        return;
      }
      let idx = 1;
      setStreamedAnswer(chars.slice(0, idx).join(''));
      setIsAnswerComplete(false);
      if (answerRef.current) answerRef.current.scrollTop = 0;
      updateAnswerScroll();
      answerStreamTimerRef.current = setInterval(() => {
        idx = Math.min(chars.length, idx + 1);
        setStreamedAnswer(chars.slice(0, idx).join(''));
        scrollAnswerToBottom();
        if (idx >= chars.length) {
          stopAnswerStream();
          setIsAnswerComplete(true);
          callbacksRef.current.onPhaseChange?.('answered');
          callbacksRef.current.onFinish?.();
        }
      }, 42);
    },
    [clamp, scrollAnswerToBottom, updateAnswerScroll]
  );

  useEffect(() => {
    if (state !== 'idle') setLastActiveState(state);
    if (state !== 'answer') setIsHistoryOpen(false);

    const prev = prevStateRef.current;
    prevStateRef.current = state;

    if (state === 'question') {
      stopThinkingTimer();
      stopAnswerStream();
      setIsInternalThinking(false);
      setIsAnswerComplete(false);
      setIsHistoryOpen(false);
      startQuestionSpeech(question);
    } else if (state === 'answer') {
      stopQuestionTimers();
      stopThinkingTimer();
      stopAnswerStream();
      setIsHistoryOpen(false);

      if (appearanceOnly) {
        setIsInternalThinking(false);
        setIsAnswerComplete(Boolean(finished));
        setStreamedAnswer(answer);
        requestAnimationFrame(syncAllScrolls);
      } else if (finished) {
        setIsInternalThinking(false);
        setIsAnswerComplete(true);
        setStreamedAnswer(answer);
        callbacksRef.current.onPhaseChange?.('answered');
        requestAnimationFrame(syncAllScrolls);
      } else if (prev === 'thinking' || !clamp) {
        setIsInternalThinking(false);
        callbacksRef.current.onPhaseChange?.('answering');
        startAnswerStream(answer);
      } else {
        setIsInternalThinking(true);
        setIsAnswerComplete(false);
        callbacksRef.current.onPhaseChange?.('thinking');
        thinkingDelayTimerRef.current = setTimeout(() => {
          setIsInternalThinking(false);
          callbacksRef.current.onPhaseChange?.('answering');
          startAnswerStream(answer);
        }, 2800);
      }
    } else {
      stopQuestionTimers();
      stopThinkingTimer();
      stopAnswerStream();
      setIsInternalThinking(false);
      setIsAnswerComplete(false);
      setStreamedAnswer(answer);
      requestAnimationFrame(syncAllScrolls);
    }
  }, [state]);

  useEffect(() => {
    if (finished) {
      stopThinkingTimer();
      stopAnswerStream();
      setIsInternalThinking(false);
      setIsAnswerComplete(true);
      setStreamedAnswer(answer);
      callbacksRef.current.onPhaseChange?.('answered');
      requestAnimationFrame(syncAllScrolls);
    }
  }, [finished]);

  useEffect(() => {
    stopAnswerStream();
    setStreamedAnswer(answer);
    scrollAnswerToBottom();
  }, [answer]);

  useEffect(() => {
    if (state === 'question') {
      startQuestionSpeech(question);
    }
  }, [question]);

  useEffect(() => {
    const aEl = answerRef.current;
    const hEl = historyRef.current;
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => syncAllScrolls());
      if (aEl) observer.observe(aEl);
      if (hEl) observer.observe(hEl);
    }
    requestAnimationFrame(syncAllScrolls);
    return () => observer?.disconnect();
  }, [isHistoryOpen, activeState, syncAllScrolls]);

  useEffect(() => {
    return () => {
      stopQuestionTimers();
      stopThinkingTimer();
      stopAnswerStream();
    };
  }, []);

  const startThumbDrag = (e: React.PointerEvent<HTMLDivElement>, container: HTMLElement | null) => {
    if (!container) return;
    e.stopPropagation();
    e.preventDefault();
    const thumbEl = e.currentTarget;
    const railEl = thumbEl.parentElement;
    if (!railEl) return;
    setIsDraggingScroll(true);
    thumbEl.setPointerCapture(e.pointerId);
    const startY = e.clientY;
    const startScrollTop = container.scrollTop;
    const railRect = railEl.getBoundingClientRect();
    const scrollable = Math.max(1, container.scrollHeight - container.clientHeight);
    const thumbH = container === answerRef.current ? answerScroll.thumbH : historyScroll.thumbH;
    const thumbTravel = Math.max(1, railRect.height * (1 - thumbH / 100));

    const onMove = (moveEvent: PointerEvent) => {
      const dy = moveEvent.clientY - startY;
      container.scrollTop = startScrollTop + (dy / thumbTravel) * scrollable;
    };
    const onUp = () => {
      setIsDraggingScroll(false);
      updateAnswerScroll();
      updateHistoryScroll();
      thumbEl.removeEventListener('pointermove', onMove);
      thumbEl.removeEventListener('pointerup', onUp);
      thumbEl.removeEventListener('pointercancel', onUp);
    };
    thumbEl.addEventListener('pointermove', onMove);
    thumbEl.addEventListener('pointerup', onUp);
    thumbEl.addEventListener('pointercancel', onUp);
  };

  const toggleHistory = () => {
    setIsHistoryOpen(prev => {
      const next = !prev;
      requestAnimationFrame(() => {
        if (next && historyRef.current) {
          historyRef.current.scrollTop = historyRef.current.scrollHeight;
        }
        syncAllScrolls();
      });
      return next;
    });
  };

  const resolvedHistory = useMemo<QaHistoryTurn[]>(() => {
    if (history && history.length > 0) return history;
    return [
      {
        id: 'sample-1',
        question: '请介绍一下展厅的核心导览服务',
        answer: '欢迎来到智慧展厅！我们支持全天候实时语音问答、展区路线指引、核心产品讲解与多语种互动导览服务。',
      },
      {
        id: 'sample-2',
        question: '请问如何快速检索产品与案例资料？',
        answer: '您可以点击左侧金刚区的「产品中心」或「案例展示」，也可以直接对我说出您想了解的业务关键词。',
      },
      {
        id: 'sample-3',
        question: question?.trim() || '请给我一直说人工智能四个字',
        answer:
          answer?.trim() ||
          '人工智能人工智能人工智能人工智能人工智能人工智能人工智能人工智能人工智能人工智能人工智能人工智能...',
      },
    ];
  }, [history, question, answer]);

  const canShowHistory = appearanceOnly
    ? activeState === 'answer'
    : !(state === 'idle' && !forceVisible) && (activeState === 'answer' || isAnswerComplete);

  const isBeamActive = useMemo(() => {
    if (state === 'idle' && !forceVisible) return false;
    if (activeState === 'thinking') return true;
    if (activeState === 'answer') {
      if (finished !== undefined) return !finished;
      return !isAnswerComplete || isInternalThinking;
    }
    return false;
  }, [state, forceVisible, activeState, finished, isAnswerComplete, isInternalThinking]);

  const topBlueText = useMemo(() => {
    if (activeState === 'question') {
      if (listeningText?.trim()) return listeningText.trim();
      if (isQuestionSpoken && streamedQuestion) return streamedQuestion;
      if (appearanceOnly && question?.trim()) return question.trim();
      return '聆听中…';
    }
    return question?.trim() || '请介绍一下西湖景区的核心游览路线、特色景点以及公共便民服务？';
  }, [activeState, listeningText, isQuestionSpoken, streamedQuestion, appearanceOnly, question]);

  const bottomAnswerText = useMemo(() => {
    if (activeState === 'question') return '';
    if (activeState === 'thinking' || isInternalThinking) return '思考中…';
    return clamp ? streamedAnswer : answer;
  }, [activeState, isInternalThinking, clamp, streamedAnswer, answer]);

  const answerLines = useMemo(() => {
    if (activeState !== 'answer') return 1;
    const len = Array.from(bottomAnswerText || '').length;
    return Math.min(4, Math.max(1, Math.ceil(len / 26)));
  }, [activeState, bottomAnswerText]);

  const cardClasses = [
    'scene-qa-card',
    `is-${state}`,
    `is-active-${activeState}`,
    clamp ? 'is-clamped' : '',
    visibleAnswerLines != null ? 'has-line-limit' : '',
    state === 'idle' && !forceVisible ? 'is-idle' : '',
    activeState === 'thinking' || activeState === 'answer' ? 'has-answer-row' : '',
    isHistoryOpen ? 'is-history' : '',
    canShowHistory ? 'can-show-history' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const cardStyle = {
    '--answer-lines': answerLines,
    '--scene-qa-visible-lines': activeState === 'thinking' ? 1 : visibleAnswerLines,
  } as CSSProperties;

  return (
    <div data-scene-presentation className={cardClasses} style={cardStyle}>
      <div className="scene-qa-surface" onTransitionEnd={syncAllScrolls}>
        {isHistoryOpen ? (
          <>
            <div className="scene-qa-history-header">
              <span className="scene-qa-history-title">历史对话（{resolvedHistory.length}）</span>
            </div>
            <div className="scene-qa-scroll-wrap">
              <div
                ref={historyRef}
                className="scene-qa-history-list"
                onWheel={e => e.stopPropagation()}
                onScroll={updateHistoryScroll}
              >
                {resolvedHistory.map((item, idx) => (
                  <div key={item.id ?? idx} className="scene-qa-history-item">
                    <p className="scene-qa-history-q">{item.question}</p>
                    <p className="scene-qa-history-a">{item.answer}</p>
                  </div>
                ))}
              </div>
              <div
                className={`scene-qa-minimal-scrollbar${historyScroll.visible || isDraggingScroll ? ' is-visible' : ''}${isDraggingScroll ? ' is-dragging' : ''}`}
              >
                <div
                  className="scene-qa-minimal-thumb"
                  style={{ height: `${historyScroll.thumbH}%`, top: `${historyScroll.thumbTop}%` }}
                  onPointerDown={e => startThumbDrag(e, historyRef.current)}
                />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="scene-qa-question-row">
              <p className="scene-qa-question">
                {(activeState !== 'question' || isQuestionSpoken) && (
                  <span className="scene-qa-sr-only">游客：</span>
                )}
                {topBlueText}
              </p>
            </div>

            {(activeState === 'thinking' || activeState === 'answer') && (
              <div className="scene-qa-answer-area">
                <div className="scene-qa-scroll-wrap">
                  <div
                    ref={answerRef}
                    className={`scene-qa-answer${muted && activeState === 'answer' ? ' is-muted' : ''}`}
                    onWheel={e => e.stopPropagation()}
                    onScroll={updateAnswerScroll}
                  >
                    {bottomAnswerText && <p className="scene-qa-answer-text">{bottomAnswerText}</p>}
                    {children}
                  </div>
                  <div
                    className={`scene-qa-minimal-scrollbar${answerScroll.visible || isDraggingScroll ? ' is-visible' : ''}${isDraggingScroll ? ' is-dragging' : ''}`}
                  >
                    <div
                      className="scene-qa-minimal-thumb"
                      style={{ height: `${answerScroll.thumbH}%`, top: `${answerScroll.thumbTop}%` }}
                      onPointerDown={e => startThumbDrag(e, answerRef.current)}
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {(canShowHistory || isHistoryOpen) && (
          <div className="scene-qa-in-footer-collapse">
            <div className="scene-qa-in-footer-inner">
              <div className="scene-qa-in-footer">
                <button
                  type="button"
                  className={`scene-qa-inline-btn${isHistoryOpen ? ' is-active' : ''}${appearanceOnly ? ' is-preview-only' : ''}`}
                  disabled={appearanceOnly}
                  aria-disabled={appearanceOnly}
                  onPointerDown={e => {
                    if (!appearanceOnly) e.stopPropagation();
                  }}
                  onClick={e => {
                    e.stopPropagation();
                    if (!appearanceOnly) toggleHistory();
                  }}
                >
                  <svg
                    className="scene-qa-inline-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {!isHistoryOpen ? (
                      <>
                        <path d="M15 5h4v4" />
                        <path d="M5 15v4h4" />
                      </>
                    ) : (
                      <>
                        <path d="M19 9h-4V5" />
                        <path d="M9 19H5v-4" />
                      </>
                    )}
                  </svg>
                  <span>{isHistoryOpen ? '收起历史' : '查看历史'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {isBeamActive && (
        <div className="scene-qa-border-beam" aria-hidden="true">
          <div className="scene-qa-border-beam-runner" />
        </div>
      )}
    </div>
  );
}
