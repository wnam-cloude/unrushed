import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES } from '../data/prompts';
import { PromptBag } from '../data/shuffle';
import type { Category, Prompt } from '../data/prompts';
import type { Mode, Round } from '../types';
import { useStore } from '../state/store';
import { MainPage } from '../features/main/MainPage';
import { SessionView } from '../features/session/SessionView';
import { SettingsPanel } from '../features/settings/SettingsPanel';
import type { SettingsTab } from '../features/settings/SettingsPanel';

type View = 'main' | 'session';

interface TopicSel {
  category: Category;
  prompt: Prompt;
}

function bagKey(cat: string): string {
  return `unrushed-bag-${cat}`;
}

export function Shell() {
  const { settings, streak, addRound } = useStore();

  const [view, setView] = useState<View>('main');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('practice');
  const [settingsRound, setSettingsRound] = useState<Round | null>(null);
  const [mode, setMode] = useState<Mode>('off-the-cuff');
  const [catId, setCatId] = useState(CATEGORIES[0].id);
  const [sessionKey, setSessionKey] = useState(0);

  // One no-repeat bag per category; history persisted to localStorage.
  const bags = useMemo(() => {
    const m = new Map<string, PromptBag>();
    for (const c of CATEGORIES) {
      const b = new PromptBag(c.prompts);
      try {
        b.load(JSON.parse(localStorage.getItem(bagKey(c.id)) ?? 'null'));
      } catch {
        /* first run */
      }
      m.set(c.id, b);
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const take = (id: string, persist = true): TopicSel => {
    const c = CATEGORIES.find((x) => x.id === id) ?? CATEGORIES[0];
    const p = bags.get(c.id)!.next();
    if (persist) {
      try {
        localStorage.setItem(bagKey(c.id), JSON.stringify(bags.get(c.id)!.save()));
      } catch {
        /* storage full; bag still works in-memory */
      }
    }
    return { category: c, prompt: p };
  };

  // Initial topic: the first starter of the default category.
  const [topic, setTopic] = useState<TopicSel>(() => take(CATEGORIES[0].id, false));

  // Theme follows settings.
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  const spin = () => setTopic(take(catId));
  const changeCategory = (id: string) => {
    setCatId(id);
    setTopic(take(id));
  };

  const startSession = () => {
    setSessionKey((k) => k + 1);
    setView('session');
  };

  // The single sub-page (settings icon) holds everything: settings, plans,
  // data, saved videos. Opening a saved video happens inside that panel.
  const openSettings = (tab: SettingsTab = 'practice', round: Round | null = null) => {
    setSettingsTab(tab);
    setSettingsRound(round);
    setSettingsOpen(true);
  };

  const closeSettings = () => {
    setSettingsOpen(false);
    setSettingsRound(null);
  };

  return (
    <>
      {view === 'session' ? (
        <SessionView
          key={sessionKey}
          topic={topic}
          mode={mode}
          settings={settings}
          streak={streak}
          onExit={() => setView('main')}
          onAgain={() => setSessionKey((k) => k + 1)}
          onNewTopic={() => {
            setTopic(take(catId));
            setSessionKey((k) => k + 1);
          }}
          onPlay={(r) => openSettings('videos', r)}
          onOpenPlans={() => openSettings('plans')}
          onRoundSaved={addRound}
        />
      ) : (
        <MainPage
          topic={topic}
          mode={mode}
          speechMin={settings.speechMin}
          researchMin={settings.researchMin}
          onMode={setMode}
          onSpin={spin}
          onCategory={changeCategory}
          onStart={startSession}
          onSettings={() => openSettings('practice')}
        />
      )}
      {settingsOpen && (
        <SettingsPanel initialTab={settingsTab} initialPlaying={settingsRound} onClose={closeSettings} />
      )}
    </>
  );
}
