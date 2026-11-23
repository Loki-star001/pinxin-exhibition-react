import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowUp, ChevronDown, ChevronLeft, ChevronRight, Delete } from 'lucide-react';
import { pinyinCandidates, type PinyinCandidate } from './keyboardPinyin';
import { deleteKeyboardSelection, replaceKeyboardSelection } from './keyboardEditing';
import './SceneTouchKeyboard.css';

export interface SceneTouchKeyboardProps {
  modelValue: string;
  start?: number;
  end?: number;
  phrases?: string[];
  anchorEl?: HTMLElement | null;
  targetEl?: HTMLElement | null;
  onEdit: (value: string, cursor: number) => void;
  onClose: () => void;
  onSubmit: () => void;
  onActivity: () => void;
  onHeight: (height: number) => void;
}

const numberKeys = Array.from('1234567890');
const pageSize = 6;

export default function SceneTouchKeyboard({
  modelValue,
  start = 0,
  end = 0,
  phrases = [],
  anchorEl = null,
  targetEl = null,
  onEdit,
  onClose,
  onSubmit,
  onActivity,
  onHeight,
}: SceneTouchKeyboardProps) {
  const keyboardRef = useRef<HTMLElement>(null);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const isUserMovedRef = useRef(false);
  const positionRef = useRef<{ x: number; y: number } | null>(null);
  positionRef.current = position;

  const [language, setLanguage] = useState<'zh' | 'en'>('zh');
  const [symbols, setSymbols] = useState(false);
  const [uppercase, setUppercase] = useState(false);
  const [composition, setComposition] = useState('');
  const [page, setPage] = useState(0);

  const candidates = useMemo(() => (composition ? pinyinCandidates(composition, phrases) : []), [composition, phrases]);
  const pageCandidates = useMemo(
    () => candidates.slice(page * pageSize, (page + 1) * pageSize),
    [candidates, page]
  );

  useEffect(() => {
    setPage(0);
  }, [composition]);

  const initPosition = () => {
    if (isUserMovedRef.current && positionRef.current) return;
    if (!keyboardRef.current) return;
    const target = targetEl || keyboardRef.current.parentElement;
    if (!target) return;

    const targetRect = target.getBoundingClientRect();
    const kw = keyboardRef.current.offsetWidth || 960;
    const kh = keyboardRef.current.offsetHeight || 420;
    const containerWidth = target.offsetWidth || 1080;
    const containerHeight = target.offsetHeight || 1920;
    const scaleX = targetRect.width / containerWidth || 1;
    const scaleY = targetRect.height / containerHeight || 1;

    let initX = (containerWidth - kw) / 2;
    let initY = containerHeight - kh - 24;

    if (anchorEl) {
      const anchorRect = anchorEl.getBoundingClientRect();
      const relLeft = (anchorRect.left - targetRect.left) / scaleX;
      const relTop = (anchorRect.top - targetRect.top) / scaleY;
      const relBottom = (anchorRect.bottom - targetRect.top) / scaleY;
      const relWidth = anchorRect.width / scaleX;

      const gap = 16;
      const belowY = relBottom + gap;
      const maxPossibleY = containerHeight - kh - 16;

      if (belowY <= maxPossibleY) {
        initY = belowY;
      } else {
        const aboveY = relTop - kh - gap;
        if (aboveY >= 16) initY = aboveY;
        else initY = Math.max(16, maxPossibleY);
      }
      initX = relLeft + (relWidth - kw) / 2;
    }

    const minX = 16;
    const maxX = Math.max(minX, containerWidth - kw - 16);
    const minY = 16;
    const maxY = Math.max(minY, containerHeight - kh - 16);

    const nextPos = {
      x: Math.max(minX, Math.min(initX, maxX)),
      y: Math.max(minY, Math.min(initY, maxY)),
    };
    positionRef.current = nextPos;
    setPosition(nextPos);
  };

  useEffect(() => {
    const el = keyboardRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (keyboardRef.current) {
        onHeight(keyboardRef.current.offsetHeight);
        if (!isUserMovedRef.current && !positionRef.current) {
          initPosition();
        }
      }
    });
    observer.observe(el);
    requestAnimationFrame(initPosition);
    return () => observer.disconnect();
  }, []);

  const startDrag = (event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    if (!keyboardRef.current) return;

    onActivity();
    setIsDragging(true);
    isUserMovedRef.current = true;

    if (!positionRef.current) initPosition();
    const dragStartPos = {
      x: positionRef.current?.x ?? 24,
      y: positionRef.current?.y ?? 1000,
    };
    const dragStartPointer = { x: event.clientX, y: event.clientY };

    const target = event.currentTarget || keyboardRef.current;
    try {
      target.setPointerCapture(event.pointerId);
    } catch {}

    let dragging = true;
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || !keyboardRef.current) return;
      const host = targetEl || keyboardRef.current.parentElement;
      if (!host) return;

      const hostRect = host.getBoundingClientRect();
      const containerW = host.offsetWidth || 1080;
      const containerH = host.offsetHeight || 1920;
      const scaleX = hostRect.width / containerW || 1;
      const scaleY = hostRect.height / containerH || 1;

      const dx = (e.clientX - dragStartPointer.x) / scaleX;
      const dy = (e.clientY - dragStartPointer.y) / scaleY;

      const kw = keyboardRef.current.offsetWidth || 960;
      const kh = keyboardRef.current.offsetHeight || 420;

      const minX = 12;
      const maxX = Math.max(minX, containerW - kw - 12);
      const minY = 12;
      const maxY = Math.max(minY, containerH - kh - 12);

      const nextPos = {
        x: Math.max(minX, Math.min(dragStartPos.x + dx, maxX)),
        y: Math.max(minY, Math.min(dragStartPos.y + dy, maxY)),
      };
      positionRef.current = nextPos;
      setPosition(nextPos);
      onActivity();
    };

    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      setIsDragging(false);
      try {
        target.releasePointerCapture(e.pointerId);
      } catch {}
      target.removeEventListener('pointermove', onPointerMove);
      target.removeEventListener('pointerup', onPointerUp);
      target.removeEventListener('pointercancel', onPointerUp);
    };

    target.addEventListener('pointermove', onPointerMove);
    target.addEventListener('pointerup', onPointerUp);
    target.addEventListener('pointercancel', onPointerUp);
  };

  const handleHeaderPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest('button')) return;
    startDrag(event);
  };

  const keyboardStyle = useMemo<CSSProperties>(() => {
    if (!position) {
      return { opacity: 0, pointerEvents: 'none' };
    }
    return {
      left: `${position.x}px`,
      top: `${position.y}px`,
      bottom: 'auto',
      right: 'auto',
      opacity: 1,
    };
  }, [position]);

  const letterRows = useMemo(
    () =>
      symbols
        ? [Array.from('@#$%&*()-='), Array.from('!?/\\:;\'"[]'), Array.from('{}<>_+~`|')]
        : ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map(row =>
            Array.from(language === 'en' && uppercase ? row.toUpperCase() : row)
          ),
    [symbols, language, uppercase]
  );

  const edit = (change: { value: string; cursor: number }) => {
    onActivity();
    onEdit(change.value, change.cursor);
  };

  const insert = (text: string) => edit(replaceKeyboardSelection(modelValue, text, start, end));

  const choose = (candidate: PinyinCandidate) => {
    insert(candidate.text);
    setComposition(prev => prev.slice(candidate.consumed));
  };

  const commit = (): { value: string; cursor: number } | null => {
    if (!composition) return null;
    let remaining = composition;
    let value = modelValue;
    let selStart = start;
    let selEnd = end;
    while (remaining) {
      const next = pinyinCandidates(remaining, phrases)[0];
      const result = replaceKeyboardSelection(value, next?.text || remaining, selStart, selEnd);
      value = result.value;
      selStart = selEnd = result.cursor;
      remaining = next ? remaining.slice(next.consumed) : '';
    }
    setComposition('');
    edit({ value, cursor: selStart });
    return { value, cursor: selStart };
  };

  const press = (key: string) => {
    onActivity();
    if (language === 'zh' && !symbols && /^[a-z]$/.test(key)) {
      setComposition(prev => (prev.length < 24 ? prev + key : prev));
    } else {
      const committed = commit();
      if (committed) {
        edit(replaceKeyboardSelection(committed.value, key, committed.cursor, committed.cursor));
      } else {
        insert(key);
      }
    }
  };

  const backspace = () => {
    onActivity();
    if (composition) setComposition(prev => prev.slice(0, -1));
    else edit(deleteKeyboardSelection(modelValue, start, end));
  };

  const space = () => {
    onActivity();
    if (composition) choose(candidates[0] || { text: composition, consumed: composition.length });
    else insert(' ');
  };

  const toggleLanguage = () => {
    commit();
    setLanguage(prev => (prev === 'zh' ? 'en' : 'zh'));
    setSymbols(false);
    onActivity();
  };

  const toggleSymbols = () => {
    commit();
    setSymbols(prev => !prev);
    onActivity();
  };

  const toggleUppercase = () => {
    commit();
    setLanguage('en');
    setUppercase(prev => !prev);
    onActivity();
  };

  const close = () => {
    commit();
    onClose();
  };

  const submit = () => {
    commit();
    requestAnimationFrame(() => onSubmit());
  };

  return (
    <section
      ref={keyboardRef}
      className={`scene-touch-keyboard${isDragging ? ' is-dragging' : ''}`}
      style={keyboardStyle}
      aria-label="屏幕键盘"
      onPointerDown={() => onActivity()}
      onClick={e => e.stopPropagation()}
      onKeyDown={e => {
        e.stopPropagation();
        onActivity();
      }}
    >
      <div
        className="scene-keyboard-drag-handle"
        aria-label="拖动键盘"
        title="按住拖拽移动键盘"
        onPointerDown={startDrag}
      >
        <span className="scene-keyboard-drag-pill" />
      </div>

      <div className="scene-keyboard-candidates" onPointerDown={handleHeaderPointerDown}>
        <span className="scene-keyboard-composition" aria-live="polite">
          {composition || (language === 'zh' ? '中文拼音' : 'English')}
        </span>
        <div className="scene-keyboard-candidate-list">
          {pageCandidates.map(candidate => (
            <button
              key={candidate.text}
              type="button"
              aria-label={`候选词 ${candidate.text}`}
              onClick={() => choose(candidate)}
            >
              {candidate.text}
            </button>
          ))}
        </div>
        {candidates.length > pageSize && (
          <>
            <button
              type="button"
              className="scene-keyboard-page"
              aria-label="上一页候选词"
              disabled={page === 0}
              onClick={() => setPage(p => p - 1)}
            >
              <ChevronLeft size={32} />
            </button>
            <button
              type="button"
              className="scene-keyboard-page"
              aria-label="下一页候选词"
              disabled={(page + 1) * pageSize >= candidates.length}
              onClick={() => setPage(p => p + 1)}
            >
              <ChevronRight size={32} />
            </button>
          </>
        )}
        <button type="button" className="scene-keyboard-close" aria-label="收起键盘" onClick={close}>
          <ChevronDown size={40} />
        </button>
      </div>

      <div className="scene-keyboard-row">
        {numberKeys.map(key => (
          <button key={key} type="button" aria-label={`输入 ${key}`} onClick={() => press(key)}>
            {key}
          </button>
        ))}
      </div>

      {letterRows.map((row, index) => (
        <div key={index} className={`scene-keyboard-row${!symbols && index === 1 ? ' is-middle' : ''}`}>
          {index === 2 && !symbols && (
            <button
              type="button"
              className="scene-keyboard-modifier"
              aria-label="切换大小写"
              aria-pressed={uppercase}
              onClick={toggleUppercase}
            >
              <ArrowUp size={32} />
            </button>
          )}
          {row.map(key => (
            <button key={key} type="button" aria-label={`输入 ${key}`} onClick={() => press(key)}>
              {key}
            </button>
          ))}
          {index === 2 && (
            <button type="button" className="scene-keyboard-modifier" aria-label="退格" onClick={backspace}>
              <Delete size={36} />
            </button>
          )}
        </div>
      ))}

      <div className="scene-keyboard-row scene-keyboard-bottom">
        <button type="button" className="scene-keyboard-modifier" aria-label="切换中英文" onClick={toggleLanguage}>
          {language === 'zh' ? '中 / EN' : 'EN / 中'}
        </button>
        <button type="button" className="scene-keyboard-modifier" aria-label="切换字母与符号" onClick={toggleSymbols}>
          {symbols ? 'ABC' : '#+='}
        </button>
        <button
          type="button"
          aria-label={`输入 ${language === 'zh' ? '，' : ','}`}
          onClick={() => press(language === 'zh' ? '，' : ',')}
        >
          {language === 'zh' ? '，' : ','}
        </button>
        <button type="button" className="scene-keyboard-space" aria-label="空格" onClick={space}>
          空格
        </button>
        <button
          type="button"
          aria-label={`输入 ${language === 'zh' ? '。' : '.'}`}
          onClick={() => press(language === 'zh' ? '。' : '.')}
        >
          {language === 'zh' ? '。' : '.'}
        </button>
        <button
          type="button"
          className="scene-keyboard-send"
          aria-label="键盘发送问题"
          disabled={!modelValue.trim() && !composition}
          onClick={submit}
        >
          发送
        </button>
      </div>
    </section>
  );
}
