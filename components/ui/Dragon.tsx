// Blethery's friend on screen: a round little dino-dragon (Jack, 2026-11-04:
// "a kind of dinosaur dragon type cute little monster", Duolingo-esque). Flat
// shapes, no outlines, big eyes; the moving parts are classed so globals.css
// can flap, blink, wag and wave them by mood. Its colours are its own, the same
// by day and night, like a sticker.
//
//   idle  sits and breathes: slow wings, a blink, a lazy tail
//   fly   flaps hard (the opening flight)
//   wave  hovers and waves hello
//   cheer bounces with its arms up
//   walk  steps along on its little feet
//
// Its face shows a feeling (lib/talk/feelings.ts): calm (the usual open
// smile), happy and excited (eyes shut in a grin), sad (brows up, a frown, a
// tear), surprised (wide eyes, a little O) and cross (brows down, a wobbly
// frown, hot cheeks).

import type { Feeling } from '@/lib/talk/feelings';

export type Mood = 'idle' | 'fly' | 'wave' | 'cheer' | 'walk';

const C = {
  body: '#3CCB8C',
  shade: '#2DB67C',
  limb: '#22A06B',
  wing: '#8FE6BF',
  muzzle: '#6FDCAA',
  belly: '#FFF1C9',
  stripe: '#F3D998',
  horn: '#FFB938',
  cheek: '#FF9EAA',
  pupil: '#1E2A32',
  nostril: '#1E7A52',
  mouth: '#6B2430',
  tongue: '#FF6F7A',
  tear: '#8FD3F5',
  hot: '#FF7A7A',
};

const brow = { fill: 'none', stroke: C.pupil, strokeWidth: 6, strokeLinecap: 'round' } as const;

/** Open eyes with their pupils, which a blink squashes. */
function OpenEyes({ r = 21, pupil = 12.5, dy = 0 }: { r?: number; pupil?: number; dy?: number }) {
  return (
    <g className="dragon-eyes">
      <circle cx="96" cy="115" r={r} fill="#fff" />
      <circle cx="144" cy="115" r={r} fill="#fff" />
      <g className="dragon-look">
        <circle cx="100" cy={118 + dy} r={pupil} fill={C.pupil} />
        <circle cx="140" cy={118 + dy} r={pupil} fill={C.pupil} />
        <circle cx="104.5" cy={112.5 + dy} r={pupil * 0.37} fill="#fff" />
        <circle cx="144.5" cy={112.5 + dy} r={pupil * 0.37} fill="#fff" />
        <circle cx="96.5" cy={123.5 + dy} r={pupil * 0.16} fill="#fff" />
        <circle cx="136.5" cy={123.5 + dy} r={pupil * 0.16} fill="#fff" />
      </g>
    </g>
  );
}

function Eyes({ face }: { face: Feeling }) {
  if (face === 'happy' || face === 'excited')
    return <path d="M80 121 Q96 101 112 121 M128 121 Q144 101 160 121" {...brow} strokeWidth={7} />;
  if (face === 'sad')
    return (
      <>
        <OpenEyes dy={5} pupil={11.5} />
        <path d="M78 95 L106 86 M134 86 L162 95" {...brow} />
        <path d="M84 134 Q79 143 84 147 Q89 143 84 134 Z" fill={C.tear} />
      </>
    );
  if (face === 'surprised')
    return (
      <>
        <OpenEyes r={23} pupil={8} dy={-3} />
        <path d="M80 84 Q96 74 112 84 M128 84 Q144 74 160 84" {...brow} />
      </>
    );
  if (face === 'cross')
    return (
      <>
        <OpenEyes pupil={11} dy={2} />
        <path d="M78 90 L110 101 M130 101 L162 90" {...brow} strokeWidth={7} />
      </>
    );
  return <OpenEyes />;
}

function Mouth({ face }: { face: Feeling }) {
  if (face === 'happy' || face === 'excited')
    return (
      <>
        <path
          d="M100 151 Q120 184 140 151 Z"
          fill={C.mouth}
          stroke={C.mouth}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M110 164 Q120 157 130 164 Q120 172 110 164 Z" fill={C.tongue} />
        <path d="M107 151 L110 158 L113 151 Z" fill="#fff" />
      </>
    );
  if (face === 'sad')
    return <path d="M108 162 Q120 151 132 162" {...brow} stroke={C.mouth} strokeWidth={5} />;
  if (face === 'surprised') return <ellipse cx="120" cy="160" rx="7" ry="9" fill={C.mouth} />;
  if (face === 'cross')
    return (
      <path
        d="M106 160 Q113 154 120 160 Q127 166 134 160"
        {...brow}
        stroke={C.mouth}
        strokeWidth={5}
      />
    );
  return (
    <>
      <path
        d="M105 152 Q120 173 135 152 Z"
        fill={C.mouth}
        stroke={C.mouth}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M112 160 Q120 155 128 160 Q120 166 112 160 Z" fill={C.tongue} />
      <path d="M110 152 L113 158 L116 152 Z" fill="#fff" />
    </>
  );
}

export default function Dragon({
  mood = 'idle',
  size = 120,
  className = '',
  perch = false,
  face = 'calm',
  still = false,
}: {
  mood?: Mood;
  size?: number;
  className?: string;
  face?: Feeling;
  /** Drawn without moving (an older line's dragon, so only the latest one breathes). */
  still?: boolean;
  /** Where the opening flight lands (components/ui/DragonFlight.tsx). */
  perch?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 240 240"
      width={size}
      height={size}
      data-mood={mood}
      data-dragon-perch={perch || undefined}
      className={`dragon ${still ? 'dragon-still' : ''} ${className}`}
      aria-hidden
    >
      <g className="dragon-whole">
        <g className="dragon-tail">
          <path
            d="M150 188 Q192 202 206 174 Q213 158 205 146"
            fill="none"
            stroke={C.shade}
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M205 128 L219 152 L192 150 Z"
            fill={C.horn}
            stroke={C.horn}
            strokeWidth="6"
            strokeLinejoin="round"
          />
        </g>
        <path
          className="dragon-wing dragon-wing-l"
          d="M78 132 C62 100 42 82 18 74 C24 90 22 102 28 112 C36 108 44 112 48 121 C55 118 63 123 66 134 Z"
          fill={C.wing}
          stroke={C.shade}
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path
          className="dragon-wing dragon-wing-r"
          d="M162 132 C178 100 198 82 222 74 C216 90 218 102 212 112 C204 108 196 112 192 121 C185 118 177 123 174 134 Z"
          fill={C.wing}
          stroke={C.shade}
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <g fill={C.horn} stroke={C.horn} strokeWidth="6" strokeLinejoin="round">
          <path d="M88 92 Q79 72 78 52 Q92 64 104 86 Z" />
          <path d="M152 92 Q161 72 162 52 Q148 64 136 86 Z" />
          <path d="M112 80 Q120 62 128 80 Z" />
        </g>
        <ellipse className="dragon-foot-l" cx="97" cy="198" rx="17" ry="11" fill={C.limb} />
        <ellipse className="dragon-foot-r" cx="143" cy="198" rx="17" ry="11" fill={C.limb} />
        {/* The body in shade, then lighter over it up and left: a soft crescent of shadow. */}
        <ellipse cx="120" cy="138" rx="58" ry="62" fill={C.shade} />
        <ellipse cx="116" cy="134" rx="53" ry="57" fill={C.body} />
        <ellipse
          cx="90"
          cy="94"
          rx="13"
          ry="7"
          fill="#fff"
          opacity=".35"
          transform="rotate(-30 90 94)"
        />
        <ellipse cx="120" cy="170" rx="35" ry="27" fill={C.belly} />
        <path
          d="M98 170 Q120 176 142 170 M102 181 Q120 187 138 181"
          fill="none"
          stroke={C.stripe}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <ellipse
          cx="76"
          cy="143"
          rx={face === 'cross' ? 11 : 9}
          ry={face === 'cross' ? 7 : 6}
          fill={face === 'cross' ? C.hot : C.cheek}
        />
        <ellipse
          cx="164"
          cy="143"
          rx={face === 'cross' ? 11 : 9}
          ry={face === 'cross' ? 7 : 6}
          fill={face === 'cross' ? C.hot : C.cheek}
        />
        <Eyes face={face} />
        <ellipse cx="120" cy="146" rx="22" ry="11" fill={C.muzzle} />
        <ellipse cx="113" cy="142" rx="2.6" ry="2" fill={C.nostril} />
        <ellipse cx="127" cy="142" rx="2.6" ry="2" fill={C.nostril} />
        <Mouth face={face} />
        {/* Arms last, so a raised one shows over the cheek. Each turns on its shoulder. */}
        <g className="dragon-arm dragon-arm-l">
          <ellipse cx="58" cy="165" rx="8.5" ry="13" fill={C.limb} transform="rotate(32 58 165)" />
        </g>
        <g className="dragon-arm dragon-arm-r">
          <ellipse
            cx="182"
            cy="165"
            rx="8.5"
            ry="13"
            fill={C.limb}
            transform="rotate(-32 182 165)"
          />
        </g>
      </g>
    </svg>
  );
}
