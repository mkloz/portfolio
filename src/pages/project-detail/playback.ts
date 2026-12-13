export const parseDemoLength = (length: string) => {
  const [minutes, seconds] = length.split(':').map(Number);
  return Number.isFinite(minutes) && Number.isFinite(seconds) ? minutes * 60 + seconds : 0;
};

export const formatPlaybackTime = (seconds: number) => {
  if (!Number.isFinite(seconds)) return '0:00';
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0')}`;
};

export type DemoMediaStatus = 'loading' | 'ready' | 'buffering' | 'error';
