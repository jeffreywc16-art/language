// The column every app screen sits in, below the phone's status bar. Shell's
// screens, their waits and the screens that can't be shown share it.
export function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="mx-auto w-full max-w-2xl px-4 pb-24"
      style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
    >
      {children}
    </div>
  );
}
