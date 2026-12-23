import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { CATEGORIES } from '../../data/prompts';
import type { Category, Prompt } from '../../data/prompts';
import { BRAND } from '../../brand';
import type { Mode } from '../../types';

export interface TopicSelection {
  category: Category;
  prompt: Prompt;
}

interface Props {
  topic: TopicSelection;
  mode: Mode;
  speechMin: number;
  researchMin: number;
  onMode: (m: Mode) => void;
  onSpin: () => void;
  onCategory: (id: string) => void;
  onStart: () => void;
  onSettings: () => void;
}

const MODES: { id: Mode; label: string; emoji: string; blurb: string }[] = [
  {
    id: 'off-the-cuff',
    label: 'Off the cuff',
    emoji: '🧠',
    blurb: 'Minimal prep. Try to think quick on your feet.',
  },
  {
    id: 'deep-research',
    label: 'Deep research',
    emoji: '🔍',
    blurb: "Spin a topic, set a research timer, then start the speech timer whenever you're ready.",
  },
];

function fmtDuration(sec: number): string {
  const t = Math.max(0, Math.floor(sec));
  const m = Math.floor(t / 60);
  const r = t % 60;
  return m && r ? `${m} min ${r} sec` : m ? `${m} min` : t === 0 ? '0 min' : `${r} sec`;
}

function sizeClass(text: string): string {
  const n = text.length;
  return n <= 16 ? 'is-short' : n <= 36 ? 'is-med' : 'is-long';
}

export function MainPage({
  topic,
  mode,
  speechMin,
  researchMin,
  onMode,
  onSpin,
  onCategory,
  onStart,
  onSettings,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [rolling, setRolling] = useState<string | null>(null);
  const [hasSpun, setHasSpun] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);

  const spin = () => {
    if (rolling) return;
    const pool = topic.category.prompts;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || pool.length === 0) {
      setHasSpun(true);
      onSpin();
      return;
    }
    const start = performance.now();
    const tick = () => {
      setRolling(pool[Math.floor(Math.random() * pool.length)].t);
      if (performance.now() - start < 620) {
        timers.current.push(window.setTimeout(tick, 70));
      } else {
        timers.current = [];
        setRolling(null);
        setHasSpun(true);
        onSpin();
      }
    };
    tick();
  };

  const activeMode = MODES.find((m) => m.id === mode) ?? MODES[0];
  const phrase = rolling ?? topic.prompt.t;
  const timeLabel = fmtDuration((mode === 'deep-research' ? researchMin : speechMin) * 60);

  return (
    <main className="page">
      <div className="atmosphere" aria-hidden="true" />

      <header className="brand">
        <p className="brand-mark">{BRAND.wordmark}</p>
      </header>

      <section className="stage">
        <div className="stage-body">
          <div className="controls">
            <div className="mode-switch" role="radiogroup" aria-label="Practice mode">
              <span
                className="mode-thumb"
                aria-hidden="true"
                style={{ '--i': mode === 'off-the-cuff' ? 0 : 1 } as CSSProperties}
              />
              {MODES.map((m) => {
                const on = m.id === mode;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    tabIndex={on ? 0 : -1}
                    disabled={!!rolling}
                    className={`mode-option ${on ? 'is-active' : ''}`}
                    onClick={() => onMode(m.id)}
                  >
                    <span className="mode-emoji" aria-hidden="true">
                      {m.emoji}
                    </span>
                    <span className="mode-label">{m.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mode-blurb">{activeMode.blurb}</p>

            <div className={`niche-select ${menuOpen ? 'is-open' : ''}`} ref={menuRef}>
              <button
                type="button"
                className="niche-trigger"
                disabled={!!rolling}
                aria-haspopup="listbox"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                <span className="niche-emoji" aria-hidden="true">
                  {topic.category.emoji}
                </span>
                <span className="niche-label">{topic.category.label}</span>
                <span className="niche-caret" aria-hidden="true" />
              </button>
              {menuOpen && (
                <div className="niche-menu" role="listbox" aria-label="Topic niche">
                  {CATEGORIES.map((c) => {
                    const on = c.id === topic.category.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        role="option"
                        aria-selected={on}
                        className={`niche-option ${on ? 'is-active' : ''}`}
                        onClick={() => {
                          onCategory(c.id);
                          setMenuOpen(false);
                        }}
                      >
                        <span className="niche-emoji" aria-hidden="true">
                          {c.emoji}
                        </span>
                        <span className="niche-label">{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <section
            className={`reel ${rolling ? 'is-spinning' : 'is-landed'}`}
            key={rolling ?? topic.prompt.t}
          >
            <p className="reel-eyebrow">{rolling ? 'Drawing…' : hasSpun ? 'Your topic' : 'Ready'}</p>
            <p className={`reel-phrase ${sizeClass(phrase)}`}>{phrase}</p>
          </section>
          <p className="sr-only" aria-live="polite">
            {hasSpun && !rolling ? `Your topic: ${topic.prompt.t}` : ''}
          </p>
        </div>
      </section>

      <div className="actions">
        <div className="actions-main">
          <button type="button" className="btn primary" onClick={spin} disabled={!!rolling}>
            {rolling ? 'Spinning…' : hasSpun ? 'Spin again' : 'Spin'}
          </button>
          <button type="button" className="btn secondary" onClick={onStart} disabled={!!rolling}>
            {mode === 'deep-research' ? `Start ${timeLabel} research` : `Start ${timeLabel} timer`}
          </button>
        </div>
        <button type="button" className="settings-trigger" aria-label="Settings" onClick={onSettings}>
          <GearIcon />
        </button>
      </div>
    </main>
  );
}

function GearIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
