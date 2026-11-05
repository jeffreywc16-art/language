import Dragon from '@/components/ui/Dragon';

// The dragon with no money (Jack, 2026-11-05: "a sad dragon with no money"),
// for when credit runs out (components/ui/BasicSweep.tsx): it holds its purse
// open in front of it, and now and then a moth flutters out of it. Reduced
// motion: the moth just sits on the purse's lip.

export default function BrokeDragon() {
  return (
    <div className="relative mx-auto h-[150px] w-[150px]" aria-hidden>
      <Dragon size={150} face="sad" />
      <svg
        viewBox="0 0 60 48"
        width="62"
        height="50"
        className="absolute -bottom-[4px] left-1/2 -translate-x-1/2"
      >
        <path d="M8 18 Q4 44 30 46 Q56 44 52 18 Z" fill="#c98d4a" />
        <path d="M8 18 Q30 26 52 18 Q30 10 8 18 Z" fill="#5a3a1c" />
        <path
          d="M12 20 Q30 28 48 20"
          fill="none"
          stroke="#8a5a2b"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="30" cy="36" r="3" fill="#a8743a" />
      </svg>
      <svg
        viewBox="0 0 24 16"
        width="22"
        height="15"
        className="broke-moth absolute bottom-[32px] left-[66px]"
      >
        <g className="broke-moth-wings" fill="#b9b2a6">
          <ellipse cx="7" cy="7" rx="7" ry="5" />
          <ellipse cx="17" cy="7" rx="7" ry="5" />
        </g>
        <ellipse cx="12" cy="9" rx="2" ry="5" fill="#6f675c" />
      </svg>
    </div>
  );
}
