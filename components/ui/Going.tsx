'use client';

import { useLinkStatus } from 'next/link';

// Inside a Link: dims what it wraps while the next page is on its way. Every
// page here is rendered on request, so a tap otherwise gives nothing back until
// the page lands (2026-11-02, Emil Kowalski's rules).
export default function Going({
  className = 'block',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const { pending } = useLinkStatus();
  return (
    <span className={`${className} transition-opacity duration-150 ${pending ? 'opacity-50' : ''}`}>
      {children}
    </span>
  );
}
