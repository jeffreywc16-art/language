'use client';

import Icon from '@/components/ui/Icon';

// The one primary action: tap to talk, tap to send. A big chunky button that
// presses down into its lip; coral while it records, with a ring rippling out.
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
      className={`btn btn-round relative h-20 w-20 ${recording ? 'btn-rec' : ''}`}
    >
      {recording && <span className="absolute inset-0 animate-ping rounded-full bg-rec/30" />}
      {busy && !recording ? (
        <span className="spinner" />
      ) : (
        <Icon name={recording ? 'stop' : 'mic'} size={recording ? 26 : 34} />
      )}
      {recording && (
        <span className="absolute -top-8 font-mono text-sm text-ink-faint tabular-nums">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </span>
      )}
    </button>
  );
}
