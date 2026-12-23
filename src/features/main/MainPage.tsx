import { useState } from 'react';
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
  onMode: (m: Mode) => void;
  onSpin: () => void;
  onCategory: (id: string) => void;
  onStart: () => void;
  onSettings: () => void;
}

export function MainPage({ topic, mode, onMode, onSpin, onCategory, onStart, onSettings }: Props) {
  const [showCategory, setShowCategory] = useState(false);

  return (
    <main className="page">
      <header className="topbar">
        <span className="wordmark">{BRAND.wordmark}</span>
        <button className="iconbtn" aria-label="Settings" onClick={onSettings}>
          <GearIcon />
        </button>
      </header>

      <section className="modes">
        <button
          className={mode === 'off-the-cuff' ? 'seg on' : 'seg'}
          onClick={() => onMode('off-the-cuff')}
        >
          Off the cuff
        </button>
        <button
          className={mode === 'deep-research' ? 'seg on' : 'seg'}
          onClick={() => onMode('deep-research')}
        >
          Deep research
        </button>
      </section>

      <button className="catline" onClick={() => setShowCategory((v) => !v)}>
        {topic.category.label}
        <span className="catcaret">{showCategory ? '▴' : '▾'}</span>
      </button>
      {showCategory && (
        <div className="catrow" role="listbox">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              role="option"
              aria-selected={c.id === topic.category.id}
              className={c.id === topic.category.id ? 'chip on' : 'chip'}
              onClick={() => {
                onCategory(c.id);
                setShowCategory(false);
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      <section className="topiccard">
        <p className="prompt">{topic.prompt.t}</p>
      </section>

      <footer className="actions">
        <button className="btn ghost" onClick={onSpin}>
          Spin
        </button>
        <button className="btn" onClick={onStart}>
          Start
        </button>
      </footer>
    </main>
  );
}

function GearIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
