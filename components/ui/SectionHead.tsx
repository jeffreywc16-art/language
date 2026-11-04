// A section's name inside a screen (one-way-kit): one size, one ink. The
// screen's own name is PageHead's. scripts/check-one-way.mjs keeps <h2> in
// here (the legal pages' prose, the install steps and the out-of-credit card
// aside).
export default function SectionHead({
  children,
  className = 'mb-1',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <h2 className={`text-sm font-semibold text-ink-faint ${className}`}>{children}</h2>;
}
