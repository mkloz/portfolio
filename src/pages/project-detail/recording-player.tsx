import { Maximize2, Minimize2, Pause, Play, RefreshCw, Volume2, VolumeX, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { Demo } from '@/data/projects';

import { type DemoMediaStatus, formatPlaybackTime, parseDemoLength } from './playback';

interface PlayerProps {
  title: string;
  demo: Demo;
  demos: Demo[];
  fallbackPoster: string;
  onSelect: (demo: Demo) => void;
  onClose: () => void;
}

export function RecordingPlayer({ title, demo, demos, fallbackPoster, onSelect, onClose }: PlayerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const clickRef = useRef<number | undefined>(undefined);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [status, setStatus] = useState<DemoMediaStatus>('loading');
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const length = duration || parseDemoLength(demo.length);
  const failed = status === 'error';
  const waiting = playing && (status === 'loading' || status === 'buffering');

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const previous = document.body.style.overflow;
    const update = () => setFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener('fullscreenchange', update);
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      window.clearTimeout(clickRef.current);
      document.removeEventListener('fullscreenchange', update);
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = speed;
  }, [demo.link, speed]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!playing) {
      video.pause();
      return;
    }
    let current = true;
    void video.play().catch((error: unknown) => {
      if (!current) return;
      const blocked = error instanceof DOMException && ['AbortError', 'NotAllowedError'].includes(error.name);
      setStatus(blocked ? 'ready' : 'error');
      setPlaying(false);
    });
    return () => {
      current = false;
    };
  }, [demo.link, playing]);

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => {
      setPlaying(false);
      setStatus('error');
    }, 15000);
    return () => window.clearTimeout(timer);
  }, [waiting, demo.link]);

  const select = (next: Demo) => {
    if (next.link === demo.link) return;
    window.clearTimeout(clickRef.current);
    setTime(0);
    setDuration(0);
    setStatus('loading');
    if (failed) setPlaying(true);
    onSelect(next);
  };

  const toggle = () => {
    if (failed) {
      setStatus('loading');
      setTime(0);
      videoRef.current?.load();
      setPlaying(true);
    } else setPlaying((value) => !value);
  };

  const expand = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
      return;
    }
    const frame = frameRef.current;
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (frame?.requestFullscreen && document.fullscreenEnabled) {
      await frame.requestFullscreen().catch(() => video?.webkitEnterFullscreen?.());
    } else video?.webkitEnterFullscreen?.();
  };

  const shortcuts = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'f') void expand();
    else if (key === 'm') setMuted((value) => !value);
    else if (key === 'k') toggle();
    else return;
    event.preventDefault();
  };

  const playLabel = failed ? 'Retry video' : playing ? 'Pause video' : 'Play video';

  return (
    <dialog
      className="recording-dialog"
      ref={dialogRef}
      aria-label={title + ' screen recordings'}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={shortcuts}>
      <div className="recording-toolbar">
        <span className="recording-project">{title}</span>
        {demos.length > 1 ? (
          <div role="group" aria-label="Choose demo device" className="recording-switch">
            {demos.map((item) => (
              <button
                type="button"
                key={item.device}
                aria-pressed={demo.device === item.device}
                onClick={() => select(item)}>
                {item.device}
              </button>
            ))}
          </div>
        ) : (
          <span className="capitalize">{demo.device}</span>
        )}
        <button type="button" className="recording-action" aria-label="Close recording" onClick={onClose}>
          <X size={23} aria-hidden />
        </button>
      </div>

      <div className="recording-frame" ref={frameRef}>
        <button
          type="button"
          className="recording-surface"
          aria-label={playLabel + ', ' + demo.device}
          aria-keyshortcuts="Enter Space K M F"
          onClick={(event) => {
            window.clearTimeout(clickRef.current);
            if (!event.detail || failed) toggle();
            else if (event.detail === 1) clickRef.current = window.setTimeout(toggle, 220);
          }}
          onDoubleClick={() => {
            window.clearTimeout(clickRef.current);
            void expand();
          }}>
          <video
            key={demo.link}
            ref={videoRef}
            playsInline
            muted={muted}
            preload="metadata"
            src={demo.link}
            poster={demo.preview ?? fallbackPoster}
            onLoadedMetadata={(event) => {
              event.currentTarget.playbackRate = speed;
              const value = event.currentTarget.duration;
              if (Number.isFinite(value)) setDuration(value);
            }}
            onCanPlay={() => setStatus((value) => (value === 'error' ? value : 'ready'))}
            onPlaying={() => {
              setPlaying(true);
              setStatus('ready');
            }}
            onWaiting={() => setStatus('buffering')}
            onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onError={() => {
              setPlaying(false);
              setStatus('error');
            }}
          />
          {failed ? (
            <span className="recording-feedback" role="alert">
              <RefreshCw size={26} aria-hidden />
              Recording unavailable. Try again.
            </span>
          ) : waiting ? (
            <span className="recording-feedback" role="status">
              <span className="recording-spinner" aria-hidden />
              {status === 'loading' ? 'Loading recording' : 'Buffering'}
            </span>
          ) : (
            !playing && (
              <span className="recording-feedback" aria-hidden>
                <span className="recording-play">
                  <Play fill="currentColor" size={22} />
                </span>
              </span>
            )
          )}
        </button>
        <div className="recording-controls">
          <button type="button" className="recording-action" aria-label={playLabel} onClick={toggle}>
            {failed ? (
              <RefreshCw size={18} />
            ) : playing ? (
              <Pause size={18} fill="currentColor" />
            ) : (
              <Play size={18} fill="currentColor" />
            )}
          </button>
          <span className="recording-time">
            {formatPlaybackTime(time)} / {formatPlaybackTime(length)}
          </span>
          <input
            aria-label="Seek video"
            type="range"
            min={0}
            max={length || 1}
            step={0.1}
            disabled={!duration || failed}
            value={Math.min(time, length)}
            aria-valuetext={formatPlaybackTime(time)}
            style={{ backgroundSize: (length ? Math.min(100, (100 * time) / length) : 0) + '% 3px' }}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              if (videoRef.current) videoRef.current.currentTime = value;
              setTime(value);
            }}
          />
          <button
            type="button"
            className="recording-action recording-speed"
            title="Change playback speed"
            onClick={() => setSpeed(speed === 2 ? 1 : speed + 0.5)}>
            <span className="sr-only">Playback speed </span>
            {speed}&times;
          </button>
          <button
            type="button"
            className="recording-action"
            aria-keyshortcuts="M"
            aria-label={muted ? 'Unmute video' : 'Mute video'}
            onClick={() => setMuted((value) => !value)}>
            {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
          </button>
          <button
            type="button"
            className="recording-action"
            aria-keyshortcuts="F"
            aria-label={fullscreen ? 'Exit full screen' : 'Enter full screen'}
            onClick={() => void expand()}>
            {fullscreen ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
          </button>
        </div>
      </div>
    </dialog>
  );
}
