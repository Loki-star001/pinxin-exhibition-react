import {
  forwardRef,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import './SceneQaInput.css';

const SceneTouchKeyboard = lazy(() => import('./SceneTouchKeyboard'));

export interface SceneQaInputHandle {
  focus: () => void;
  closeKeyboard: () => void;
  openKeyboard: () => void;
}

export interface SceneQaInputProps {
  placeholder?: string;
  editable?: boolean;
  modelValue?: string;
  disabled?: boolean;
  stoppable?: boolean;
  phrases?: string[];
  orb?: ReactNode;
  onUpdateModelValue?: (value: string) => void;
  onSubmit?: () => void;
  onStop?: () => void;
  onKeyboardChange?: (open: boolean) => void;
  onKeyboardHeight?: (height: number) => void;
  onActivity?: () => void;
}

const SceneQaInput = forwardRef<SceneQaInputHandle, SceneQaInputProps>(function SceneQaInput(
  {
    placeholder = '点击左侧，开启对话交流',
    editable = false,
    modelValue = '',
    disabled = false,
    stoppable = false,
    phrases,
    orb,
    onUpdateModelValue,
    onSubmit,
    onStop,
    onKeyboardChange,
    onKeyboardHeight,
    onActivity,
  },
  ref
) {
  const fieldRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [keyboardTarget, setKeyboardTarget] = useState<HTMLElement | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const keyboardOpenRef = useRef(false);
  keyboardOpenRef.current = keyboardOpen;
  const composingRef = useRef(false);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const pendingCursorRef = useRef<number | null>(null);

  const rememberSelection = useCallback(() => {
    const start = fieldRef.current?.selectionStart ?? modelValue.length;
    const end = fieldRef.current?.selectionEnd ?? start;
    setSelection({ start, end });
  }, [modelValue.length]);

  const closeKeyboard = useCallback(() => {
    if (!keyboardOpenRef.current) return;
    keyboardOpenRef.current = false;
    setKeyboardOpen(false);
    onKeyboardChange?.(false);
    onActivity?.();
  }, [onKeyboardChange, onActivity]);

  const toggleKeyboard = useCallback(() => {
    if (keyboardOpenRef.current) {
      closeKeyboard();
      return;
    }
    const target = formRef.current?.closest<HTMLElement>('.kiosk-screen,.scene-edit-canvas') ?? null;
    if (!target) return;
    setKeyboardTarget(target);
    rememberSelection();
    keyboardOpenRef.current = true;
    setKeyboardOpen(true);
    onKeyboardChange?.(true);
    onActivity?.();
    requestAnimationFrame(() => fieldRef.current?.focus({ preventScroll: true }));
  }, [closeKeyboard, rememberSelection, onKeyboardChange, onActivity]);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => fieldRef.current?.focus(),
      closeKeyboard,
      openKeyboard: toggleKeyboard,
    }),
    [closeKeyboard, toggleKeyboard]
  );

  useEffect(() => {
    if (pendingCursorRef.current !== null && fieldRef.current) {
      const c = pendingCursorRef.current;
      pendingCursorRef.current = null;
      fieldRef.current.setSelectionRange(c, c);
    }
  }, [modelValue]);

  useEffect(() => () => closeKeyboard(), []);

  const handleInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateModelValue?.(event.target.value);
    const start = event.target.selectionStart ?? event.target.value.length;
    const end = event.target.selectionEnd ?? start;
    setSelection({ start, end });
    onActivity?.();
  };

  const guardComposition = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && (event.nativeEvent.isComposing || composingRef.current || event.keyCode === 229)) {
      event.preventDefault();
    }
  };

  const openFromField = () => {
    rememberSelection();
    if (!keyboardOpenRef.current) toggleKeyboard();
  };

  const editFromKeyboard = (value: string, cursor: number) => {
    setSelection({ start: cursor, end: cursor });
    pendingCursorRef.current = cursor;
    onUpdateModelValue?.(value);
    onActivity?.();
  };

  const submitInput = () => {
    if (!composingRef.current) onSubmit?.();
  };

  return (
    <>
      <form
        ref={formRef}
        data-scene-presentation
        className="scene-qa-input"
        onPointerDown={e => {
          e.stopPropagation();
          onActivity?.();
        }}
        onKeyDown={e => {
          e.stopPropagation();
          onActivity?.();
        }}
        onSubmit={e => {
          e.preventDefault();
          submitInput();
        }}
      >
        <div className="scene-qa-input-bar">
          {orb}
          {editable || keyboardOpen ? (
            <input
              ref={fieldRef}
              value={modelValue}
              type="text"
              className="scene-qa-input-field"
              placeholder={placeholder}
              disabled={disabled}
              maxLength={200}
              autoComplete="off"
              inputMode={keyboardOpen ? 'none' : 'text'}
              aria-label="输入问题"
              onSelect={rememberSelection}
              onClick={openFromField}
              onKeyUp={rememberSelection}
              onCompositionStart={() => {
                composingRef.current = true;
              }}
              onCompositionEnd={() => {
                composingRef.current = false;
              }}
              onKeyDown={guardComposition}
              onChange={handleInput}
            />
          ) : (
            <span className="scene-qa-input-field is-static">{placeholder}</span>
          )}

          {(editable || keyboardOpen) && modelValue?.trim() && !stoppable ? (
            <button type="submit" className="scene-qa-input-action is-send" aria-label="发送消息" disabled={disabled}>
              <svg
                className="scene-qa-input-icon"
                viewBox="0 0 48 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M42 6 22 26" />
                <path d="M42 6 28 42 22 26 6 20 42 6Z" />
              </svg>
            </button>
          ) : stoppable ? (
            <button
              type="button"
              className="scene-qa-input-action is-stop"
              aria-label="停止回答"
              onPointerDown={e => e.stopPropagation()}
              onClick={e => {
                e.stopPropagation();
                onStop?.();
              }}
            >
              <svg className="scene-qa-input-icon" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <circle cx="24" cy="24" r="20" stroke="#F53F3F" strokeWidth="4" />
                <rect x="16" y="16" width="16" height="16" rx="3" fill="#F53F3F" />
              </svg>
            </button>
          ) : (
            <button
              type="button"
              className="scene-qa-input-action"
              aria-label="软键盘输入"
              aria-expanded={keyboardOpen}
              disabled={disabled}
              onPointerDown={e => e.preventDefault()}
              onClick={toggleKeyboard}
            >
              <svg className="scene-qa-input-icon" viewBox="0 0 48 48" fill="none" aria-hidden="true">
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
            </button>
          )}
        </div>
      </form>

      {keyboardOpen &&
        keyboardTarget &&
        createPortal(
          <Suspense fallback={null}>
            <SceneTouchKeyboard
              modelValue={modelValue}
              start={selection.start}
              end={selection.end}
              phrases={phrases}
              anchorEl={formRef.current}
              targetEl={keyboardTarget}
              onEdit={editFromKeyboard}
              onClose={closeKeyboard}
              onSubmit={submitInput}
              onActivity={() => onActivity?.()}
              onHeight={h => onKeyboardHeight?.(h)}
            />
          </Suspense>,
          keyboardTarget
        )}
    </>
  );
});

export default SceneQaInput;
