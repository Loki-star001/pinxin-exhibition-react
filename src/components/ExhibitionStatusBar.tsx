import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudOff,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import './ExhibitionStatusBar.css';

const calendar = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
const wallClock = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const weatherUrl = import.meta.env.VITE_EXHIBITION_WEATHER_URL as string | undefined;
const weatherLocation = import.meta.env.VITE_EXHIBITION_WEATHER_LOCATION as string | undefined;
const volumeStorageKey = 'pinxin-exhibition-volume';

export interface ExhibitionStatusBarProps {
  logoUrl: string;
  volume: number;
  fullscreen: boolean;
  fullscreenError: boolean;
  onUpdateVolume: (value: number) => void;
  onToggleFullscreen: () => void;
}

export default function ExhibitionStatusBar({
  logoUrl,
  volume,
  fullscreen,
  fullscreenError,
  onUpdateVolume,
  onToggleFullscreen,
}: ExhibitionStatusBarProps) {
  const [now, setNow] = useState(() => new Date());
  const [online, setOnline] = useState(() => navigator.onLine);
  const [weatherData, setWeatherData] = useState<{ code: number; daylight: boolean } | undefined>(undefined);
  const [volumeOpen, setVolumeOpen] = useState(false);

  const weatherRequestRef = useRef<AbortController | undefined>(undefined);
  const volumeControlRef = useRef<HTMLDivElement>(null);
  const volumeButtonRef = useRef<HTMLButtonElement>(null);
  const volumeSliderRef = useRef<HTMLInputElement>(null);
  const onUpdateVolumeRef = useRef(onUpdateVolume);
  onUpdateVolumeRef.current = onUpdateVolume;

  const clock = useMemo(() => wallClock.format(now), [now]);
  const date = useMemo(
    () =>
      calendar
        .formatToParts(now)
        .map(part => (part.type === 'weekday' ? ' ' + part.value : part.value))
        .join(''),
    [now]
  );

  const weather = useMemo(() => {
    if (weatherData && online) {
      const { code, daylight } = weatherData;
      let Icon = Cloud;
      let label = '阴';
      if (code === 0) {
        Icon = daylight ? Sun : Moon;
        label = '晴';
      } else if (code === 1 || code === 2) {
        Icon = daylight ? CloudSun : CloudMoon;
        label = '多云';
      } else if (code === 45 || code === 48) {
        Icon = CloudFog;
        label = '雾';
      } else if (code >= 95) {
        Icon = CloudLightning;
        label = '雷雨';
      } else if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
        Icon = CloudSnow;
        label = '雪';
      } else if (code > 48) {
        Icon = CloudRain;
        label = '雨';
      }
      return { Icon, label: weatherLocation ? `${weatherLocation} · ${label}` : label };
    }
    if (!weatherUrl && import.meta.env.DEV && online) {
      return { Icon: Sun, label: '天气预览：晴' };
    }
    return { Icon: CloudOff, label: '天气暂不可用' };
  }, [weatherData, online]);

  const refreshWeather = async () => {
    if (!weatherUrl || !navigator.onLine) return;
    weatherRequestRef.current?.abort();
    const request = new AbortController();
    weatherRequestRef.current = request;
    try {
      const response = await fetch(weatherUrl, {
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(6000)]),
      });
      if (!response.ok) throw new Error('Weather request failed');
      const { current } = await response.json();
      if (!Number.isInteger(current?.weather_code) || current.weather_code < 0 || current.weather_code > 99) {
        throw new Error('Invalid weather code');
      }
      if (!request.signal.aborted) {
        setWeatherData({ code: current.weather_code, daylight: current.is_day !== 0 });
      }
    } catch {
      if (!request.signal.aborted) setWeatherData(undefined);
    }
  };

  useEffect(() => {
    const clockTimer = window.setInterval(() => setNow(new Date()), 1000);
    try {
      const saved = localStorage.getItem(volumeStorageKey);
      if (saved !== null && Number.isFinite(Number(saved))) onUpdateVolumeRef.current(Number(saved));
    } catch {
      /* Storage is optional for kiosk browsers. */
    }

    const refreshOnline = () => {
      const isOnline = navigator.onLine;
      setOnline(isOnline);
      if (isOnline) void refreshWeather();
      else {
        weatherRequestRef.current?.abort();
        setWeatherData(undefined);
      }
    };

    window.addEventListener('online', refreshOnline);
    window.addEventListener('offline', refreshOnline);

    let weatherTimer: number | undefined;
    if (weatherUrl) {
      void refreshWeather();
      weatherTimer = window.setInterval(() => void refreshWeather(), 15 * 60 * 1000);
    }

    return () => {
      window.clearInterval(clockTimer);
      window.clearInterval(weatherTimer);
      weatherRequestRef.current?.abort();
      window.removeEventListener('online', refreshOnline);
      window.removeEventListener('offline', refreshOnline);
    };
  }, []);

  useEffect(() => {
    const dismissVolume = (event: PointerEvent) => {
      const control = volumeControlRef.current;
      if (volumeOpen && control && !event.composedPath().includes(control)) {
        setVolumeOpen(false);
      }
    };
    window.addEventListener('pointerdown', dismissVolume);
    return () => window.removeEventListener('pointerdown', dismissVolume);
  }, [volumeOpen]);

  useEffect(() => {
    if (volumeOpen) {
      requestAnimationFrame(() => volumeSliderRef.current?.focus({ preventScroll: true }));
    }
  }, [volumeOpen]);

  const changeVolume = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.valueAsNumber;
    onUpdateVolume(value);
    try {
      localStorage.setItem(volumeStorageKey, String(value));
    } catch {
      /* Volume still works for this visit. */
    }
  };

  const closeVolume = () => {
    setVolumeOpen(false);
    volumeButtonRef.current?.focus({ preventScroll: true });
  };

  const displayActionLabel = fullscreen ? '收起' : '展开';
  const WeatherIcon = weather.Icon;
  const VolumeIcon = volume === 0 ? VolumeX : Volume2;
  const DisplayIcon = fullscreen ? Minimize2 : Maximize2;

  return (
    <header className="exhibit-topbar" aria-label="大屏状态栏">
      <img className="exhibit-logo" src={logoUrl} alt="品信智慧" draggable={false} />

      <div className="exhibit-status-controls">
        <div className="exhibit-clock">
          <div className="clock-line">
            <time dateTime={now.toISOString()}>{clock}</time>
            <span className="weather-condition" title={weather.label} aria-label={weather.label} role="img">
              <WeatherIcon size={23} aria-hidden="true" />
            </span>
          </div>
          <span className="calendar-date">{date}</span>
        </div>

        <span className={`screen-status${!online ? ' offline' : ''}`} role="status" title="当前设备网络状态">
          <span className="status-dot" aria-hidden="true" />
          {online ? '在线' : '离线'}
        </span>

        <div className="volume-control" ref={volumeControlRef}>
          <button
            ref={volumeButtonRef}
            className="utility-button"
            type="button"
            aria-label="音量调节"
            title="音量调节"
            aria-expanded={volumeOpen}
            aria-controls={volumeOpen ? 'exhibit-volume' : undefined}
            onClick={() => setVolumeOpen(v => !v)}
          >
            <VolumeIcon size={27} aria-hidden="true" />
          </button>
          {volumeOpen && (
            <div
              id="exhibit-volume"
              className="volume-popover"
              onKeyDown={e => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  e.preventDefault();
                  closeVolume();
                }
              }}
            >
              <div className="volume-readout">
                <label htmlFor="exhibit-volume-range">大屏音量</label>
                <output htmlFor="exhibit-volume-range">{volume}%</output>
              </div>
              <input
                id="exhibit-volume-range"
                ref={volumeSliderRef}
                type="range"
                min={0}
                max={100}
                step={1}
                value={volume}
                aria-valuetext={`${volume}%`}
                onChange={changeVolume}
              />
            </div>
          )}
        </div>

        <button
          className="utility-button"
          type="button"
          aria-label={displayActionLabel}
          title={displayActionLabel}
          aria-pressed={fullscreen}
          onClick={() => {
            setVolumeOpen(false);
            onToggleFullscreen();
          }}
        >
          <DisplayIcon size={24} aria-hidden="true" />
        </button>
        {fullscreenError && <span className="exhibit-fullscreen-message" role="status">当前窗口无法切换全屏</span>}
      </div>
    </header>
  );
}
