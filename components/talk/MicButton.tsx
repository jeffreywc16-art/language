'use client';

import Icon from '@/components/ui/Icon';

// The one primary action: tap to talk, tap to send.
export default function MicButton({
  recording,
  busy,
  seconds,
  onPress,
}: {
  recording: boolean;
  busy: boolean;
  seconds: number;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={busy && !recording}
      aria-label={recording ? '■' : '●'}
      className={`relative flex h-20 w-20 items-center justify-center rounded-full shadow-lift transition-all active:scale-95 ${
        recording
          ? 'bg-rec text-white'
          : busy
            ? 'bg-sunk text-ink-faint'
            : 'bg-accent text-accent-ink'
      }`}
    >
      {recording && <span className="absolute inset-0 animate-ping rounded-full bg-rec/30" />}
      {busy && !recording ? (
        <span className="spinner" />
      ) : (
        <Icon name={recording ? 'stop' : 'mic'} size={recording ? 26 : 32} />
      )}
      {recording && (
        <span className="absolute -top-7 font-mono text-sm text-ink-faint tabular-nums">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </span>
      )}
    </button>
  );
}
