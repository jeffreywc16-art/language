import {
  DotsGlyph,
  HomeIcon,
  KebabGlyph,
  Lines,
  Phone,
  PHONE,
  PlusSquare,
  ShareGlyph,
  Sheet,
  Tap,
} from '@/components/public/Phone';
import { brand } from '@/lib/brand';

// Step by step, with a drawing of the screen for each (Jack, 2026-10-16: "make
// it really clear"). iPhone has no install button a page can show, so it's
// Safari's own menus; Android usually gets a one-tap button, and these steps
// are for when it doesn't.

const { W, H } = PHONE;

function Step({
  n,
  title,
  children,
  picture,
}: {
  n: number;
  title: string;
  children?: React.ReactNode;
  picture: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-4 rounded-2xl border border-line bg-card p-3">
      {picture}
      <div className="flex flex-col gap-1">
        <p className="text-sm text-ink-faint">Step {n}</p>
        <p className="font-medium text-ink">{title}</p>
        {children && <p className="text-sm text-ink-soft">{children}</p>}
      </div>
    </li>
  );
}

/** Safari's bottom bar, with the address and the ··· button. */
const SafariBar = ({ ring }: { ring?: 'dots' }) => (
  <g>
    <rect x={8} y={H - 30} width={W - 16} height={20} rx={10} fill="var(--sunk)" />
    <text
      x={20}
      y={H - 17}
      fontSize={7.5}
      fill="var(--ink-faint)"
      fontFamily="system-ui, sans-serif"
    >
      {brand.domain}
    </text>
    <DotsGlyph x={W - 30} y={H - 20} />
    {ring === 'dots' && <Tap x={W - 34} y={H - 26} w={20} h={12} />}
  </g>
);

export function IPhoneSteps({ chrome }: { chrome: boolean }) {
  return (
    <ol className="flex flex-col gap-3">
      {chrome ? (
        <Step
          n={1}
          title="Tap Share in the address bar"
          picture={
            <Phone label="Chrome on iPhone, the Share button at the top right">
              <rect x={8} y={18} width={W - 16} height={18} rx={9} fill="var(--sunk)" />
              <ShareGlyph x={W - 26} y={21} s={0.85} />
              <Tap x={W - 28} y={20} w={16} h={14} />
              <Lines from={46} to={170} />
            </Phone>
          }
        >
          The square with an arrow, at the top right.
        </Step>
      ) : (
        <Step
          n={1}
          title="Tap the ··· button"
          picture={
            <Phone label="Safari on iPhone, the ··· button in the bottom bar">
              <Lines from={22} to={150} />
              <SafariBar ring="dots" />
            </Phone>
          }
        >
          At the bottom, next to the address. On older iPhones, tap the Share square there instead.
        </Step>
      )}
      {!chrome && (
        <Step
          n={2}
          title="Tap Share"
          picture={
            <Phone label="The ··· menu with Share">
              <Lines from={22} to={80} />
              <Sheet rows={['Share', 'Add Bookmark', 'Find on Page', 'Settings']} pick={0} />
            </Phone>
          }
        />
      )}
      <Step
        n={chrome ? 2 : 3}
        title="Tap Add to Home Screen"
        picture={
          <Phone label="The Share sheet with Add to Home Screen">
            <Lines from={22} to={70} />
            <Sheet
              rows={['Copy', 'Add to Reading List', 'Add to Home Screen', 'Add Bookmark']}
              pick={2}
              top={80}
            />
            <PlusSquare x={W - 24} y={80 + 8 + 2 * 18} />
          </Phone>
        }
      >
        You may need to scroll down the list a little.
      </Step>
      <Step
        n={chrome ? 3 : 4}
        title="Tap Add"
        picture={
          <Phone label="The Add to Home Screen page with Add at the top right">
            <text
              x={12}
              y={30}
              fontSize={8}
              fill="var(--ink-faint)"
              fontFamily="system-ui, sans-serif"
            >
              Cancel
            </text>
            <text
              x={W - 26}
              y={30}
              fontSize={8.5}
              fontWeight={600}
              fill="var(--accent)"
              fontFamily="system-ui, sans-serif"
            >
              Add
            </text>
            <Tap x={W - 29} y={21} w={21} h={12} />
            <HomeIcon x={20} y={46} />
            <rect x={50} y={52} width={56} height={10} rx={3} fill="var(--sunk)" />
          </Phone>
        }
      >
        At the top right. {brand.name} appears on your home screen like any other app.
      </Step>
    </ol>
  );
}

export function AndroidSteps() {
  return (
    <ol className="flex flex-col gap-3">
      <Step
        n={1}
        title="Tap the ⋮ menu"
        picture={
          <Phone label="Chrome on Android, the menu at the top right">
            <rect x={8} y={18} width={W - 26} height={18} rx={9} fill="var(--sunk)" />
            <KebabGlyph x={W - 11} y={22} />
            <Tap x={W - 15} y={19} w={8} h={16} />
            <Lines from={46} to={170} />
          </Phone>
        }
      >
        At the top right of Chrome.
      </Step>
      <Step
        n={2}
        title="Tap Add to home screen"
        picture={
          <Phone label="Chrome's menu with Add to home screen">
            <Lines from={22} to={60} />
            <Sheet
              rows={['New tab', 'History', 'Add to home screen', 'Settings']}
              pick={2}
              top={60}
            />
          </Phone>
        }
      >
        It may say Install app instead.
      </Step>
      <Step
        n={3}
        title="Tap Install"
        picture={
          <Phone label="The install confirmation">
            <Lines from={22} to={70} />
            <rect
              x={12}
              y={80}
              width={W - 24}
              height={70}
              rx={10}
              fill="var(--paper)"
              stroke="var(--line)"
            />
            <HomeIcon x={22} y={90} />
            <text
              x={W - 40}
              y={140}
              fontSize={8.5}
              fontWeight={600}
              fill="var(--accent)"
              fontFamily="system-ui, sans-serif"
            >
              Install
            </text>
            <Tap x={W - 43} y={131} w={30} h={12} />
          </Phone>
        }
      />
    </ol>
  );
}
