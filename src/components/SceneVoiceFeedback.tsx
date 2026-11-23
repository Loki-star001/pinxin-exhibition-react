import type { CSSProperties } from 'react';
import { voiceFeedbackText, type VoiceFeedbackState } from './sceneVoiceFeedbackUtils';
import './SceneVoiceFeedback.css';

export interface SceneVoiceFeedbackProps {
  state: VoiceFeedbackState;
  question?: string;
  answer?: string;
  scale?: number;
  style?: CSSProperties;
}

export default function SceneVoiceFeedback({
  state,
  question = '',
  answer = '',
  scale = 1,
  style,
}: SceneVoiceFeedbackProps) {
  const text = voiceFeedbackText(state, answer);
  const cls = [
    'scene-voice-feedback',
    state === 'listening' ? 'is-listening' : '',
    state === 'thinking' || state === 'speaking' ? 'has-answer-row' : '',
    state === 'speaking' ? 'is-answer' : '',
    !text ? 'is-idle' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={cls}
      style={{ ...style, '--feedback-unit': `${scale}px` } as CSSProperties}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="scene-voice-feedback-question">
        {state === 'listening' ? text : question || '请给我一直说人工智能四个字'}
      </span>
      <div className="scene-voice-feedback-answer-collapse" aria-hidden={state === 'listening'}>
        <div className="scene-voice-feedback-answer-inner">
          {state !== 'listening' && text && (
            <span key={state} className="scene-voice-feedback-text">
              {text}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
