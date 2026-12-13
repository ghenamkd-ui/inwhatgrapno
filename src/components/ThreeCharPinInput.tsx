import React, { useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface ThreeCharPinInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  onComplete?: (completedValue: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  label?: string;
}

export const ThreeCharPinInput: React.FC<ThreeCharPinInputProps> = ({
  value,
  onChange,
  onComplete,
  disabled = false,
  autoFocus = false,
  label,
}) => {
  const [visible, setVisible] = useState(false);
  const inputRefs = [
    useRef<HTMLInputElement | null>(null),
    useRef<HTMLInputElement | null>(null),
    useRef<HTMLInputElement | null>(null),
  ];

  const chars = [...value];
  const slots = [chars[0] || '', chars[1] || '', chars[2] || ''];

  const commitSlots = (nextSlots: [string, string, string], triggerComplete = true) => {
    const joined = nextSlots.join('');
    onChange(joined);
    if (
      triggerComplete &&
      nextSlots[0] &&
      nextSlots[1] &&
      nextSlots[2] &&
      [...joined].length === 3
    ) {
      onComplete?.(joined);
    }
  };

  const handleSlotChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\s/g, '');
    const incoming = [...cleaned];

    if (incoming.length === 0) {
      const next: [string, string, string] = [...slots] as [string, string, string];
      next[index] = '';
      commitSlots(next, false);
      return;
    }

    if (incoming.length >= 3) {
      const next: [string, string, string] = [incoming[0], incoming[1], incoming[2]];
      commitSlots(next, true);
      inputRefs[2].current?.focus();
      return;
    }

    const char = incoming[incoming.length - 1];
    const next: [string, string, string] = [...slots] as [string, string, string];
    next[index] = char;
    commitSlots(next, true);
    if (index < 2) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!slots[index] && index > 0) {
        e.preventDefault();
        const next: [string, string, string] = [...slots] as [string, string, string];
        next[index - 1] = '';
        commitSlots(next, false);
        inputRefs[index - 1].current?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs[index - 1].current?.focus();
    } else if (e.key === 'ArrowRight' && index < 2) {
      e.preventDefault();
      inputRefs[index + 1].current?.focus();
    }
  };

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text').replace(/\s/g, '');
    const list = [...text];
    if (list.length <= 1) return;
    e.preventDefault();
    const next: [string, string, string] = [...slots] as [string, string, string];
    for (let offset = 0; offset < list.length && index + offset < 3; offset++) {
      next[index + offset] = list[offset];
    }
    commitSlots(next, true);
    const focusIdx = Math.min(2, index + list.length);
    inputRefs[focusIdx].current?.focus();
  };

  return (
    <div className="space-y-1.5">
      {label && (
        <span className="block text-xs font-semibold text-slate-600 dark:text-zinc-300">
          {label}
        </span>
      )}
      <div className="flex items-center justify-center gap-2.5" dir="ltr">
        {[0, 1, 2].map((idx) => (
          <input
            key={idx}
            ref={inputRefs[idx]}
            type={visible ? 'text' : 'password'}
            inputMode="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus={autoFocus && idx === 0}
            disabled={disabled}
            value={slots[idx]}
            onChange={(e) => handleSlotChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={(e) => handlePaste(idx, e)}
            onFocus={(e) => e.currentTarget.select()}
            aria-label={`الحرف ${idx + 1} من الرمز السريع`}
            className="w-14 h-14 text-center text-xl font-bold rounded-2xl bg-slate-50 dark:bg-zinc-800 border-2 border-slate-200 dark:border-zinc-700 focus:border-emerald-500 dark:focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 transition disabled:opacity-50"
          />
        ))}
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="w-10 h-10 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-500 dark:text-zinc-300 hover:text-slate-800 dark:hover:text-white flex items-center justify-center shrink-0 transition"
          aria-label={visible ? 'إخفاء الرمز' : 'إظهار الرمز'}
          title={visible ? 'إخفاء الرمز' : 'إظهار الرمز'}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};
