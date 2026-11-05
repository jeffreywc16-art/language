import Install from '@/components/public/Install';
import { brand } from '@/lib/brand';
import PageHead from '@/components/ui/PageHead';

// Built ahead of time: no wait needed, and the build fails if it ever stops being.
export const dynamic = 'error';

// Chrome and Edge fire `beforeinstallprompt` once, early, often before React
// has hydrated and Install.tsx is listening. This catches it on the first
// paint and holds it on window for the button (only on a full page load, which
// is why links here are plain <a>s; Install.tsx also listens itself).
const CATCH_PROMPT = `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__installPrompt=e;window.dispatchEvent(new Event('installprompt'))})`;

export default function InstallPage() {
  return (
    <div className="flex flex-col gap-8">
      <script dangerouslySetInnerHTML={{ __html: CATCH_PROMPT }} />
      <div className="flex flex-col gap-3">
        <PageHead size="lg" title={`Put ${brand.name} on your home screen`} />
        <p className="text-ink-soft">It opens like an app, full screen, one tap away.</p>
      </div>
      <Install />
    </div>
  );
}
