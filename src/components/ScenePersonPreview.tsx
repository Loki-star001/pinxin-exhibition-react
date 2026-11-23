import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { personMediaForMachine, type ScenePersonMedia } from './scenePersonMedia';
import './ScenePersonPreview.css';

type ClipState = 'idle' | 'speaking';
const CROSSFADE_DURATION = 260;

export interface ScenePersonPreviewProps {
  speaking: boolean;
  media?: ScenePersonMedia;
  className?: string;
  style?: CSSProperties;
}

export default function ScenePersonPreview({ speaking, media: mediaProp, className, style }: ScenePersonPreviewProps) {
  const media = useMemo(() => mediaProp ?? personMediaForMachine(), [mediaProp]);
  const clips = useMemo(
    () =>
      [
        { state: 'idle' as const, src: media.idle },
        { state: 'speaking' as const, src: media.speaking },
      ] as const,
    [media]
  );
  const posters = useMemo<Record<ClipState, string>>(
    () => ({
      idle: media.idlePoster,
      speaking: media.speakingPoster,
    }),
    [media]
  );

  const activeState: ClipState = speaking ? 'speaking' : 'idle';
  const [hasFrame, setHasFrame] = useState(false);
  const hasFrameRef = useRef(false);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const videosRef = useRef<Partial<Record<ClipState, HTMLVideoElement>>>({});
  const mountedRef = useRef(false);
  const probeRef = useRef<CanvasRenderingContext2D | null>(null);
  const renderLoopIdRef = useRef(0);

  const transitionFromRef = useRef<ClipState | null>(null);
  const transitionTargetRef = useRef<ClipState>(activeState);
  const transitionStartTimeRef = useRef(0);
  const prevStateRef = useRef<ClipState>(activeState);
  const clipValidatedRef = useRef<Record<ClipState, boolean>>({ idle: false, speaking: false });

  const markHasFrame = () => {
    if (!hasFrameRef.current) {
      hasFrameRef.current = true;
      setHasFrame(true);
    }
  };

  const setVideo = (state: ClipState, element: HTMLVideoElement | null) => {
    if (!element) {
      delete videosRef.current[state];
      return;
    }
    element.muted = true;
    element.defaultMuted = true;
    videosRef.current[state] = element;
  };

  const isValidVideoFrame = (video: HTMLVideoElement | undefined, state: ClipState): boolean => {
    if (!video || video.error || video.paused || video.readyState < 2 || !video.videoWidth) {
      return false;
    }
    if (clipValidatedRef.current[state]) return true;
    const probe = probeRef.current;
    if (!probe) return true;
    try {
      probe.globalCompositeOperation = 'copy';
      probe.drawImage(video, 0, 0, 16, 16);
      const pixels = probe.getImageData(0, 0, 16, 16).data;
      let foreground = 0;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] > 64) foreground++;
      }
      if (foreground >= 8) {
        clipValidatedRef.current[state] = true;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const resumeActive = () => {
    if (!mountedRef.current || document.visibilityState === 'hidden') return;
    const targetVideo = videosRef.current[transitionTargetRef.current];
    if (targetVideo && !targetVideo.error) {
      targetVideo.muted = true;
      targetVideo.defaultMuted = true;
      if (targetVideo.paused) void targetVideo.play().catch(() => {});
    }
    const fromState = transitionFromRef.current;
    if (fromState) {
      const fromVideo = videosRef.current[fromState];
      if (fromVideo && !fromVideo.error && fromVideo.paused) {
        fromVideo.muted = true;
        fromVideo.defaultMuted = true;
        void fromVideo.play().catch(() => {});
      }
    }
  };

  useEffect(() => {
    if (activeState === prevStateRef.current) return;
    const prev = prevStateRef.current;
    prevStateRef.current = activeState;
    if (hasFrameRef.current) {
      transitionFromRef.current = prev;
      transitionTargetRef.current = activeState;
      transitionStartTimeRef.current = 0;
    } else {
      transitionTargetRef.current = activeState;
      transitionFromRef.current = null;
      transitionStartTimeRef.current = 0;
    }
    resumeActive();
  }, [activeState]);

  useEffect(() => {
    const surface = document.createElement('canvas');
    surface.width = surface.height = 16;
    probeRef.current = surface.getContext('2d', { willReadFrequently: true });
    mountedRef.current = true;

    const render = (now: number) => {
      if (!mountedRef.current) return;
      const canvas = displayCanvasRef.current;
      if (canvas) {
        const targetState = transitionTargetRef.current;
        const fromState = transitionFromRef.current;
        const targetVideo = videosRef.current[targetState];
        const fromVideo = fromState ? videosRef.current[fromState] : null;

        const isTargetReady = isValidVideoFrame(targetVideo, targetState);
        const isFromReady = fromState ? isValidVideoFrame(fromVideo ?? undefined, fromState) : false;

        if (fromState && fromVideo && isFromReady) {
          if (isTargetReady && transitionStartTimeRef.current === 0) {
            transitionStartTimeRef.current = now;
          }

          if (transitionStartTimeRef.current > 0) {
            const elapsed = now - transitionStartTimeRef.current;
            const progress = Math.min(1, Math.max(0, elapsed / CROSSFADE_DURATION));
            const ease = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;

            const vw = (targetVideo && targetVideo.videoWidth) || fromVideo.videoWidth;
            const vh = (targetVideo && targetVideo.videoHeight) || fromVideo.videoHeight;
            if (canvas.width !== vw || canvas.height !== vh) {
              canvas.width = vw;
              canvas.height = vh;
            }

            const context = canvas.getContext('2d');
            if (context) {
              context.clearRect(0, 0, canvas.width, canvas.height);
              const alphaFrom = ease < 0.7 ? 1.0 : (1.0 - ease) / 0.3;
              if (alphaFrom > 0) {
                context.globalAlpha = Math.max(0, Math.min(1, alphaFrom));
                context.drawImage(fromVideo, 0, 0, canvas.width, canvas.height);
              }
              context.globalAlpha = Math.max(0, Math.min(1, ease));
              context.drawImage(targetVideo!, 0, 0, canvas.width, canvas.height);
              context.globalAlpha = 1.0;
              markHasFrame();
            }

            if (progress >= 1) {
              transitionFromRef.current = null;
              transitionStartTimeRef.current = 0;
              fromVideo.pause();
            }
          } else {
            const vw = fromVideo.videoWidth;
            const vh = fromVideo.videoHeight;
            if (canvas.width !== vw || canvas.height !== vh) {
              canvas.width = vw;
              canvas.height = vh;
            }
            const context = canvas.getContext('2d');
            if (context) {
              context.clearRect(0, 0, canvas.width, canvas.height);
              context.globalAlpha = 1.0;
              context.drawImage(fromVideo, 0, 0, canvas.width, canvas.height);
              markHasFrame();
            }
          }
        } else if (isTargetReady && targetVideo) {
          const vw = targetVideo.videoWidth;
          const vh = targetVideo.videoHeight;
          if (canvas.width !== vw || canvas.height !== vh) {
            canvas.width = vw;
            canvas.height = vh;
          }
          const context = canvas.getContext('2d');
          if (context) {
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.globalAlpha = 1.0;
            context.drawImage(targetVideo, 0, 0, canvas.width, canvas.height);
            markHasFrame();
          }
        }
      }
      renderLoopIdRef.current = requestAnimationFrame(render);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        cancelAnimationFrame(renderLoopIdRef.current);
        videosRef.current.idle?.pause();
        videosRef.current.speaking?.pause();
      } else {
        resumeActive();
        renderLoopIdRef.current = requestAnimationFrame(render);
      }
    };

    resumeActive();
    renderLoopIdRef.current = requestAnimationFrame(render);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pageshow', resumeActive);
    window.addEventListener('focus', resumeActive);
    window.addEventListener('pointerdown', resumeActive, { passive: true, capture: true });

    return () => {
      mountedRef.current = false;
      cancelAnimationFrame(renderLoopIdRef.current);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pageshow', resumeActive);
      window.removeEventListener('focus', resumeActive);
      window.removeEventListener('pointerdown', resumeActive, true);
      videosRef.current.idle?.pause();
      videosRef.current.speaking?.pause();
      probeRef.current = null;
    };
  }, []);

  return (
    <div
      className={className ? `scene-person-preview ${className}` : 'scene-person-preview'}
      style={style}
      role="img"
      aria-label={speaking ? '数字人正在说话' : '数字人待机'}
      data-person-state={speaking ? 'speaking' : 'idle'}
    >
      <img
        className="scene-person-fallback"
        src={posters[activeState]}
        alt=""
        aria-hidden="true"
        draggable={false}
        style={hasFrame ? { display: 'none' } : undefined}
      />
      <canvas
        ref={displayCanvasRef}
        className="scene-person-canvas"
        aria-hidden="true"
        style={!hasFrame ? { display: 'none' } : undefined}
      />
      {clips.map(clip => (
        <video
          key={clip.state}
          ref={el => setVideo(clip.state, el)}
          src={clip.src}
          autoPlay={speaking === (clip.state === 'speaking')}
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
          draggable={false}
          onLoadedData={resumeActive}
          onCanPlay={resumeActive}
        />
      ))}
    </div>
  );
}
