'use client';

import { useState, useTransition } from 'react';
import { updateConfig } from '@/app/actions/admin';
import type { Config } from '@/lib/config';
import { MICROS } from '@/lib/money/math';
import { Problem } from '@/components/pages/Shell';
import { settled } from '@/lib/result';

// Jack's knobs (lib/config.ts). Money is typed in dollars and stored in
// micro-dollars; counts and the markup as they are.

type Field = { key: keyof Config; label: string; kind: 'usd' | 'count' | 'factor' };

const FIELDS: Field[] = [
  { key: 'markup', label: 'Markup (price = cost x this)', kind: 'factor' },
  { key: 'inviteCreditMicros', label: 'Free credit per invite ($)', kind: 'usd' },
  { key: 'waitlistCreditMicros', label: 'Free credit off the waitlist ($)', kind: 'usd' },
  { key: 'freeBudgetMicros', label: 'Free credit budget per month ($)', kind: 'usd' },
  { key: 'basicDailyBudgetMicros', label: 'Basic mode budget per day ($)', kind: 'usd' },
  { key: 'basicTurnsPerDay', label: 'Basic turns per person per day', kind: 'count' },
  { key: 'basicAnswersPerDay', label: 'Basic card answers per person per day', kind: 'count' },
];

const shown = (f: Field, c: Config) =>
  String(f.kind === 'usd' ? (c[f.key] as number) / MICROS : c[f.key]);

type Named = { id: string; label: string };

// The choices come in as names only: the catalog's per-minute costs stay on
// the server, out of the browser's code.
export default function ConfigForm({
  config,
  transcribers,
  partners,
}: {
  config: Config;
  transcribers: Named[];
  partners: Named[];
}) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(FIELDS.map((f) => [f.key, shown(f, config)])),
  );
  const [transcriber, setTranscriber] = useState(config.defaultTranscriber);
  const [partner, setPartner] = useState(config.defaultPartner);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  function save() {
    const patch: Partial<Config> = { defaultTranscriber: transcriber, defaultPartner: partner };
    for (const f of FIELDS) {
      const n = Number(values[f.key]);
      if (!Number.isFinite(n) || n < 0 || (f.kind === 'factor' && n <= 0))
        return setError(`${f.label} needs a number`);
      const v = f.kind === 'usd' ? Math.round(n * MICROS) : f.kind === 'count' ? Math.round(n) : n;
      (patch as Record<string, number>)[f.key] = v;
    }
    setSaved(false);
    start(async () => {
      const r = await settled(updateConfig(patch));
      setSaved(r.ok);
      setError(r.ok ? null : r.reason);
    });
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {FIELDS.map((f) => (
        <label key={f.key} className="flex items-center justify-between gap-3 text-sm">
          <span>{f.label}</span>
          <input
            inputMode="decimal"
            value={values[f.key]}
            onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
            className="w-24 rounded-lg border border-line bg-paper px-2 py-1 text-right font-mono"
          />
        </label>
      ))}
      <Choice
        label="Default hearing"
        value={transcriber}
        onChange={setTranscriber}
        options={transcribers}
      />
      <Choice label="Default friend" value={partner} onChange={setPartner} options={partners} />
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-ink disabled:opacity-50"
        >
          {pending ? 'Saving…' : 'Save settings'}
        </button>
        {saved && <span className="text-sm text-accent">Saved</span>}
      </div>
      <Problem error={error} />
    </form>
  );
}

function Choice({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Named[];
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-line bg-paper px-2 py-1"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
