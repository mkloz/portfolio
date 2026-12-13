import {
  ArrowUpRight,
  Maximize2,
  Minimize2,
  Monitor,
  Pause,
  Play,
  RefreshCw,
  Smartphone,
  Tablet,
  Volume2,
  VolumeX
} from 'lucide-react';
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent } from 'react';
import { useEffect, useRef, useState } from 'react';

import { getSmallImageSrc } from '@/data/project-summaries';
import type { Project } from '@/data/projects';
import type { Demo } from '@/data/projects';
import { useIsMobile } from '@/hooks/use-breakpoint';
import type { ProjectAccent } from '@/lib/project-accent';
import { cn } from '@/lib/utils';

import { type DemoMediaStatus, formatPlaybackTime, parseDemoLength } from './playback';
import { SIGNAL_COLORS } from './signal-colors';

interface ProjectDemoSectionProps {
  project: Project;
  /** The project's recordings; the page renders this section only when there is at least one. */
  demos: Demo[];
  accent: ProjectAccent;
  /** Shown before a recording loads when it has no preview of its own. */
  fallbackPoster: string;
}

const DEVICE_CONFIG = {
  desktop: { icon: Monitor, frame: 'w-full', ratio: 'aspect-[16/9]', ratioLabel: '16:9' },
  laptop: { icon: Monitor, frame: 'w-11/12', ratio: 'aspect-[16/10]', ratioLabel: '16:10' },
  tablet: { icon: Tablet, frame: 'w-3/4', ratio: 'aspect-[4/3]', ratioLabel: '4:3' },
  mobile: { icon: Smartphone, frame: 'w-[min(19rem,85%)]', ratio: 'aspect-[9/16]', ratioLabel: '9:16' }
} as const;

export const ProjectDemoSection = ({ project, demos, accent, fallbackPoster }: ProjectDemoSectionProps) => {
  const isMobile = useIsMobile();
  const [activeDemo, setActiveDemo] = useState(0);
  const [isDemoPlaying, setIsDemoPlaying] = useState(false);
  const [isDemoMuted, setIsDemoMuted] = useState(true);
  const [isDemoFullscreen, setIsDemoFullscreen] = useState(false);
  const [isDemoTransitioning, setIsDemoTransitioning] = useState(false);
  const [pendingDemoIndex, setPendingDemoIndex] = useState<number | null>(null);
  const [demoMediaStatus, setDemoMediaStatus] = useState<DemoMediaStatus>('loading');
  const [demoProgress, setDemoProgress] = useState(0);
  const [demoDuration, setDemoDuration] = useState(0);
  const [demoAspectRatio, setDemoAspectRatio] = useState<number | null>(null);
  const demo: Demo | undefined = demos[activeDemo];
  const demoPoster = demo?.preview ?? fallbackPoster;
  const singleDemo = demos.length === 1 ? demos[0] : undefined;
  const SingleDemoIcon = singleDemo ? DEVICE_CONFIG[singleDemo.device].icon : Monitor;
  const videoRef = useRef<HTMLVideoElement>(null);
  const demoFrameRef = useRef<HTMLDivElement>(null);
  const demoSurfaceClickRef = useRef<number | null>(null);
  const demoTransitionRef = useRef<number | null>(null);
  const resumeDemoAfterSwitchRef = useRef<number | null>(null);
  const deviceConfig = demo ? DEVICE_CONFIG[demo.device] : DEVICE_CONFIG.desktop;
  const playbackDuration = demoDuration || (demo ? parseDemoLength(demo.length) : 0);

  const selectDemo = (index: number) => {
    if (index === activeDemo || isDemoTransitioning) return;
    if (demoSurfaceClickRef.current) window.clearTimeout(demoSurfaceClickRef.current);
    resumeDemoAfterSwitchRef.current = isDemoPlaying ? index : null;
    videoRef.current?.pause();
    setIsDemoPlaying(false);
    setPendingDemoIndex(index);
    setDemoMediaStatus('loading');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setActiveDemo(index);
      setDemoProgress(0);
      setDemoDuration(0);
      setDemoAspectRatio(null);
      return;
    }
    setIsDemoTransitioning(true);
    if (demoTransitionRef.current) window.clearTimeout(demoTransitionRef.current);
    demoTransitionRef.current = window.setTimeout(() => {
      setActiveDemo(index);
      setDemoProgress(0);
      setDemoDuration(0);
      setDemoAspectRatio(null);
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => setIsDemoTransitioning(false)));
    }, 160);
  };

  const seekDemo = (time: number) => {
    const nextTime = Math.max(0, Math.min(time, playbackDuration || 0));
    setDemoProgress(nextTime);
    if (videoRef.current) videoRef.current.currentTime = nextTime;
  };

  const toggleDemoFullscreen = async () => {
    const frame = demoFrameRef.current;
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (frame?.requestFullscreen) {
      await frame.requestFullscreen().catch(() => undefined);
      return;
    }
    video?.webkitEnterFullscreen?.();
  };

  const retryDemo = () => {
    setDemoMediaStatus('loading');
    setIsDemoPlaying(false);
    videoRef.current?.load();
  };

  const toggleDemoPlayback = () => {
    resumeDemoAfterSwitchRef.current = null;
    if (demoMediaStatus === 'error') {
      retryDemo();
      return;
    }
    setIsDemoPlaying((playing) => !playing);
  };

  const handleDemoSurfaceClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (demoSurfaceClickRef.current) {
      window.clearTimeout(demoSurfaceClickRef.current);
      demoSurfaceClickRef.current = null;
    }
    if (event.detail > 1) return;
    if (demoMediaStatus === 'error') {
      retryDemo();
      return;
    }

    demoSurfaceClickRef.current = window.setTimeout(() => {
      toggleDemoPlayback();
      demoSurfaceClickRef.current = null;
    }, 220);
  };

  const handleDemoSurfaceDoubleClick = () => {
    if (demoSurfaceClickRef.current) {
      window.clearTimeout(demoSurfaceClickRef.current);
      demoSurfaceClickRef.current = null;
    }
    void toggleDemoFullscreen();
  };

  const handleDemoSurfaceKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const key = event.key.toLowerCase();
    if (key === 'enter' || key === ' ') {
      event.preventDefault();
      toggleDemoPlayback();
      return;
    }
    if (key === 'm') {
      event.preventDefault();
      setIsDemoMuted((muted) => !muted);
      return;
    }
    if (key === 'f') {
      event.preventDefault();
      void toggleDemoFullscreen();
    }
  };

  useEffect(() => {
    const video = videoRef.current;
    if (video) video.muted = isDemoMuted;
  }, [activeDemo, isDemoMuted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isDemoPlaying) {
      // A video that is already playing never fires `playing` again, so only a start shows the buffering state.
      if (!video.paused) return;
      setDemoMediaStatus((status) => (status === 'error' ? status : 'buffering'));
      void video.play().catch((error: unknown) => {
        // An interrupted start (a pause, a switch, the element being replaced) is not a failure, and a blocked
        // autoplay just stays paused; the video's own error event reports media that cannot play.
        const name = error instanceof DOMException ? error.name : '';
        if (name === 'AbortError' || videoRef.current !== video) return;
        setIsDemoPlaying(false);
        setDemoMediaStatus(name === 'NotAllowedError' ? 'ready' : 'error');
      });
    } else {
      video.pause();
    }
  }, [activeDemo, isDemoPlaying]);

  useEffect(() => {
    const updateFullscreenState = () => setIsDemoFullscreen(document.fullscreenElement === demoFrameRef.current);
    document.addEventListener('fullscreenchange', updateFullscreenState);
    return () => document.removeEventListener('fullscreenchange', updateFullscreenState);
  }, []);

  useEffect(
    () => () => {
      if (demoSurfaceClickRef.current) window.clearTimeout(demoSurfaceClickRef.current);
      if (demoTransitionRef.current) window.clearTimeout(demoTransitionRef.current);
    },
    []
  );

  return (
    <section id="demo" className="bg-foreground py-16 text-background md:py-32">
      <div className="content-shell px-5 md:px-8 lg:px-12">
        <div className="mb-8 grid gap-4 border-t-2 border-current pt-5 md:mb-12 md:gap-8 lg:grid-cols-12 lg:items-end">
          <h2 className="case-study-primary-type max-w-[11ch] lg:col-span-8">See it in action.</h2>
          <p className="max-w-lg text-lg leading-relaxed text-background/65 lg:col-span-4">
            {demos.length > 1
              ? 'Choose a screen size and watch the product being used.'
              : 'Watch the product being used.'}
          </p>
        </div>
        <div className="grid min-w-0 gap-6 lg:grid-cols-12 lg:gap-8 lg:items-stretch">
          <div className="order-2 min-w-0 border-y border-current/25 lg:order-1 lg:col-span-3">
            {demos.length > 1 ? (
              <div
                className="mobile-scroll-strip flex snap-x snap-mandatory overflow-x-auto lg:grid lg:grid-cols-1 lg:overflow-visible"
                role="group"
                aria-label="Choose demo device">
                {demos.map((item, index) => {
                  const Icon = DEVICE_CONFIG[item.device].icon;
                  return (
                    <button
                      key={item.device}
                      type="button"
                      onClick={() => selectDemo(index)}
                      data-cursor={`Show ${item.device}`}
                      data-signal
                      data-signal-color={accent.background}
                      aria-pressed={activeDemo === index}
                      aria-busy={pendingDemoIndex === index}
                      className={cn(
                        'reactive-tab flex min-h-14 min-w-[6.5rem] flex-1 snap-start items-center justify-center gap-2 border-r border-current/25 px-2 text-left text-sm font-bold capitalize last:border-r-0 sm:min-w-[7rem] lg:min-h-16 lg:min-w-0 lg:justify-start lg:gap-3 lg:border-b lg:border-r-0 lg:px-3 lg:text-base lg:last:border-b-0',
                        activeDemo === index && 'bg-background text-foreground'
                      )}>
                      {pendingDemoIndex === index ? (
                        <span className="demo-switch-indicator" aria-hidden="true" />
                      ) : (
                        <Icon className={cn('size-5', item.device === 'tablet' && '-rotate-90')} aria-hidden="true" />
                      )}
                      <span>
                        <span>{item.device}</span>
                        <span className="mt-0.5 block font-mono text-xs opacity-60">{item.length}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : singleDemo ? (
              <div className="flex min-h-16 items-center gap-3 bg-background px-4 font-bold capitalize text-foreground">
                <SingleDemoIcon
                  className={cn('size-5', singleDemo.device === 'tablet' && '-rotate-90')}
                  aria-hidden="true"
                />
                <span>
                  {singleDemo.device} recording
                  <span className="mt-0.5 block font-mono text-xs opacity-60">{singleDemo.length}</span>
                </span>
              </div>
            ) : null}
            {demo && (
              <dl className="hidden grid-cols-2 border-t border-current/25 text-sm sm:grid">
                <div className="border-b border-r border-current/25 p-4">
                  <dt className="font-mono text-xs uppercase tracking-[0.08em] text-background/65">Frame</dt>
                  <dd className="mt-1 font-bold">{deviceConfig.ratioLabel}</dd>
                </div>
                <div className="border-b border-current/25 p-4">
                  <dt className="font-mono text-xs uppercase tracking-[0.08em] text-background/65">Run time</dt>
                  <dd className="mt-1 font-bold">{demo.length}</dd>
                </div>
                <div className="border-r border-current/25 p-4">
                  <dt className="font-mono text-xs uppercase tracking-[0.08em] text-background/65">View</dt>
                  <dd className="mt-1 font-bold capitalize">{demo.device}</dd>
                </div>
                <div className="p-4">
                  <dt className="font-mono text-xs uppercase tracking-[0.08em] text-background/65">Audio</dt>
                  <dd className="mt-1 font-bold">{isDemoMuted ? 'Muted' : 'On'}</dd>
                </div>
              </dl>
            )}
            {project.website && (
              <a
                href={project.website}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-h-14 items-center justify-between border-t border-current/25 px-4 font-bold">
                Try the live product
                <ArrowUpRight
                  className="size-4 transition-transform duration-200 group-hover:rotate-45 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </a>
            )}
          </div>
          {demo && (
            <div className="order-1 flex min-h-[15rem] min-w-0 items-center justify-center md:min-h-[32rem] lg:order-2 lg:col-span-9">
              <div
                ref={demoFrameRef}
                data-demo-fullscreen={isDemoFullscreen ? 'true' : 'false'}
                className={cn(
                  'demo-player-frame max-w-full origin-center border border-background bg-background p-2 text-foreground transition-[width,opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none md:p-3',
                  deviceConfig.frame,
                  isDemoTransitioning ? 'scale-[0.985] opacity-0' : 'scale-100 opacity-100'
                )}>
                <div className="demo-player-chrome mb-2 flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-[#ff583d]" aria-hidden="true" />
                  <span className="size-2.5 rounded-full bg-[#465bff]" aria-hidden="true" />
                  <span className="size-2.5 rounded-full bg-[#ffd400]" aria-hidden="true" />
                  <span className="ml-3 truncate font-mono text-xs text-foreground/55">
                    {project.liveDemo?.replace('https://', '') ?? project.title}
                  </span>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  aria-keyshortcuts="Enter Space M F"
                  aria-label={
                    demoMediaStatus === 'error'
                      ? 'Recording unavailable, select to retry'
                      : isDemoPlaying
                        ? 'Pause video'
                        : `Play ${demo.device} demo`
                  }
                  onClick={handleDemoSurfaceClick}
                  onDoubleClick={handleDemoSurfaceDoubleClick}
                  onKeyDown={handleDemoSurfaceKeyDown}
                  className={cn(
                    'demo-player-viewport group relative cursor-pointer select-none overflow-hidden bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white',
                    deviceConfig.ratio
                  )}
                  style={{ aspectRatio: isDemoFullscreen ? 'auto' : (demoAspectRatio ?? undefined) }}>
                  <video
                    ref={videoRef}
                    key={demo.link}
                    muted={isDemoMuted}
                    playsInline
                    preload="metadata"
                    poster={isMobile ? getSmallImageSrc(demoPoster) : demoPoster}
                    onLoadStart={() => setDemoMediaStatus('loading')}
                    onLoadedMetadata={(event) => {
                      const video = event.currentTarget;
                      setDemoDuration(video.duration);
                      if (video.videoWidth > 0 && video.videoHeight > 0) {
                        setDemoAspectRatio(video.videoWidth / video.videoHeight);
                      }
                    }}
                    onCanPlay={() => {
                      setDemoMediaStatus('ready');
                      setPendingDemoIndex(null);
                      if (resumeDemoAfterSwitchRef.current === activeDemo) {
                        resumeDemoAfterSwitchRef.current = null;
                        setIsDemoPlaying(true);
                      }
                    }}
                    onTimeUpdate={(event) => setDemoProgress(event.currentTarget.currentTime)}
                    onPlay={() => setIsDemoPlaying(true)}
                    onPlaying={() => setDemoMediaStatus('ready')}
                    onWaiting={() => setDemoMediaStatus('buffering')}
                    onStalled={() => setDemoMediaStatus('buffering')}
                    onSeeking={() => setDemoMediaStatus('buffering')}
                    onSeeked={() => setDemoMediaStatus('ready')}
                    onPause={() => setIsDemoPlaying(false)}
                    onEnded={() => setIsDemoPlaying(false)}
                    onError={() => {
                      resumeDemoAfterSwitchRef.current = null;
                      setIsDemoPlaying(false);
                      setPendingDemoIndex(null);
                      setDemoMediaStatus('error');
                    }}
                    className={cn(
                      'demo-media-treatment size-full object-contain',
                      !isDemoPlaying && demoProgress <= 0.05 && 'is-poster'
                    )}>
                    <source src={demo.link} type="video/mp4" />
                  </video>
                  {!isDemoPlaying && (
                    <span
                      className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 text-white transition-colors duration-200 group-hover:bg-black/25 motion-reduce:transition-none"
                      aria-hidden="true">
                      <span className="flex size-16 items-center justify-center rounded-full border-2 border-white bg-black/60">
                        <Play className="ml-1 size-6" aria-hidden="true" />
                      </span>
                    </span>
                  )}
                  {(demoMediaStatus === 'loading' || demoMediaStatus === 'buffering') && (
                    <span
                      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 text-white"
                      role="status"
                      aria-live="polite">
                      <span className="demo-buffering-indicator" aria-hidden="true">
                        {SIGNAL_COLORS.slice(0, 4).map((color) => (
                          <span key={color} style={{ backgroundColor: color }} />
                        ))}
                      </span>
                      <span className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.12em]">
                        {pendingDemoIndex !== null
                          ? `Switching to ${demos[pendingDemoIndex]?.device ?? 'recording'}`
                          : demoMediaStatus === 'buffering'
                            ? 'Buffering recording'
                            : 'Preparing recording'}
                      </span>
                    </span>
                  )}
                  {demoMediaStatus === 'error' && (
                    <span
                      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 px-6 text-center text-white"
                      role="alert">
                      <RefreshCw className="size-6" aria-hidden="true" />
                      <span className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.12em]">
                        Recording unavailable, select to retry
                      </span>
                    </span>
                  )}
                </div>
                <div className="demo-player-controls grid grid-cols-[auto_1fr_auto_auto] items-center gap-2 border-t border-white/20 bg-[#080808] px-2 py-2 text-white sm:gap-3 sm:px-3">
                  <button
                    type="button"
                    onClick={toggleDemoPlayback}
                    className="flex size-11 items-center justify-center border border-white/25 transition-colors hover:bg-white hover:text-black focus-visible:bg-white focus-visible:text-black"
                    aria-label={
                      demoMediaStatus === 'error' ? 'Retry video' : isDemoPlaying ? 'Pause video' : 'Play video'
                    }>
                    {demoMediaStatus === 'error' ? (
                      <RefreshCw className="size-4" aria-hidden="true" />
                    ) : isDemoPlaying ? (
                      <Pause className="size-4" aria-hidden="true" />
                    ) : (
                      <Play className="ml-0.5 size-4" aria-hidden="true" />
                    )}
                  </button>

                  <div className="grid min-w-0 gap-1">
                    <input
                      type="range"
                      min="0"
                      max={playbackDuration || 1}
                      step="0.1"
                      value={Math.min(demoProgress, playbackDuration || 1)}
                      onChange={(event) => seekDemo(Number(event.target.value))}
                      disabled={demoDuration <= 0 || demoMediaStatus === 'error'}
                      aria-label="Seek video"
                      className="h-5 min-w-0 w-full cursor-pointer accent-white"
                    />
                    <span className="font-mono text-[0.65rem] tracking-[0.04em] text-white/65">
                      {formatPlaybackTime(demoProgress)} / {formatPlaybackTime(playbackDuration)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsDemoMuted((muted) => !muted)}
                    className="flex size-11 items-center justify-center border border-white/25 transition-colors hover:bg-white hover:text-black focus-visible:bg-white focus-visible:text-black"
                    aria-label={isDemoMuted ? 'Unmute video' : 'Mute video'}
                    aria-keyshortcuts="M"
                    title={isDemoMuted ? 'Unmute video (M)' : 'Mute video (M)'}>
                    {isDemoMuted ? (
                      <VolumeX className="size-4" aria-hidden="true" />
                    ) : (
                      <Volume2 className="size-4" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void toggleDemoFullscreen()}
                    className="flex size-11 items-center justify-center border border-white/25 transition-colors hover:bg-white hover:text-black focus-visible:bg-white focus-visible:text-black"
                    aria-label={isDemoFullscreen ? 'Exit full screen' : 'Enter full screen'}
                    aria-keyshortcuts="F"
                    title={isDemoFullscreen ? 'Exit full screen (F)' : 'Enter full screen (F)'}>
                    {isDemoFullscreen ? (
                      <Minimize2 className="size-4" aria-hidden="true" />
                    ) : (
                      <Maximize2 className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
