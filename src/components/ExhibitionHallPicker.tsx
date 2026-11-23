import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { halls } from './exhibitionContent';
import './ExhibitionHallPicker.css';

type Hall = (typeof halls)[number];

export interface ExhibitionHallPickerProps {
  halls: readonly Hall[];
  value: Hall['id'];
  onChange: (id: Hall['id']) => void;
}

export default function ExhibitionHallPicker({ halls: hallOptions, value, onChange }: ExhibitionHallPickerProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [phaseClass, setPhaseClass] = useState('');
  const [cursor, setCursor] = useState(0);
  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const leaveTimerRef = useRef<number | undefined>(undefined);
  const listId = useId();

  const focusAt = (index: number) => {
    const nextIdx = (index + hallOptions.length) % hallOptions.length;
    setCursor(nextIdx);
    const buttons = listRef.current?.querySelectorAll('button');
    buttons?.[nextIdx]?.focus({ preventScroll: true });
  };

  const show = (fromKeyboard = false) => {
    window.clearTimeout(leaveTimerRef.current);
    setOpen(true);
    setMounted(true);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) {
      setPhaseClass('hall-options-enter-active hall-options-enter-from');
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setPhaseClass('hall-options-enter-active');
        });
      });
      leaveTimerRef.current = window.setTimeout(() => setPhaseClass(''), 140);
    } else {
      setPhaseClass('');
    }
    const initialIdx = Math.max(0, hallOptions.findIndex(hall => hall.id === value));
    setCursor(initialIdx);
    if (fromKeyboard) {
      requestAnimationFrame(() => {
        listRef.current?.querySelectorAll('button')[initialIdx]?.focus({ preventScroll: true });
      });
    }
  };

  const dismiss = (restoreFocus = false) => {
    window.clearTimeout(leaveTimerRef.current);
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setMounted(false);
      setPhaseClass('');
      return;
    }
    setPhaseClass('hall-options-leave-active hall-options-leave-to');
    leaveTimerRef.current = window.setTimeout(() => {
      setMounted(false);
      setPhaseClass('');
    }, 140);
  };

  const choose = (id: Hall['id']) => {
    onChange(id);
    dismiss(true);
  };

  useEffect(() => {
    const onOutside = (event: PointerEvent) => {
      if (open && pickerRef.current && !event.composedPath().includes(pickerRef.current)) {
        dismiss(false);
      }
    };
    document.addEventListener('pointerdown', onOutside);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      window.clearTimeout(leaveTimerRef.current);
    };
  }, [open]);

  const handleFocusOut = (event: React.FocusEvent<HTMLDivElement>) => {
    if (open && event.relatedTarget instanceof Node && !pickerRef.current?.contains(event.relatedTarget)) {
      dismiss(false);
    }
  };

  const currentHallTitle = hallOptions.find(hall => hall.id === value)?.title;

  return (
    <div ref={pickerRef} className="hall-picker" onBlur={handleFocusOut}>
      <button
        ref={triggerRef}
        type="button"
        className="picker-trigger"
        aria-label="选择展厅"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? dismiss(false) : show(false))}
        onKeyDown={e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            show(true);
          }
        }}
      >
        <span>{currentHallTitle}</span>
        <ChevronDown size={22} aria-hidden="true" />
      </button>

      {mounted && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="可选展厅"
          className={`picker-list ${phaseClass}`.trim()}
          onKeyDown={e => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              e.preventDefault();
              dismiss(true);
            }
          }}
        >
          {hallOptions.map((hall, index) => (
            <button
              key={hall.id}
              type="button"
              role="option"
              aria-selected={value === hall.id}
              tabIndex={index === cursor ? 0 : -1}
              onClick={() => choose(hall.id)}
              onKeyDown={e => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  focusAt(index + 1);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  focusAt(index - 1);
                } else if (e.key === 'Home') {
                  e.preventDefault();
                  focusAt(0);
                } else if (e.key === 'End') {
                  e.preventDefault();
                  focusAt(hallOptions.length - 1);
                }
              }}
            >
              {hall.title}
              {value === hall.id && <Check size={22} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
