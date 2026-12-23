import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import type { ReactNode } from 'react';
import type { Round, Settings } from '../types';
import { DEFAULT_SETTINGS } from '../types';
import { idb } from '../features/vault/idb';

interface Store {
  settings: Settings;
  rounds: Round[];
  streak: number;
  update: (patch: Partial<Settings>) => void;
  addRound: (r: Round) => void;
  removeRound: (id: string) => void;
  clearAll: () => void;
  refresh: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

type Action =
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'rounds'; rounds: Round[] }
  | { type: 'add'; round: Round }
  | { type: 'remove'; id: string };

function reducer(state: { settings: Settings; rounds: Round[] }, action: Action) {
  switch (action.type) {
    case 'settings':
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case 'rounds':
      return { ...state, rounds: action.rounds };
    case 'add':
      // Upsert: a round can be updated after the round ends (e.g. background words pass).
      return { ...state, rounds: [action.round, ...state.rounds.filter((r) => r.id !== action.round.id)] };
    case 'remove':
      return { ...state, rounds: state.rounds.filter((r) => r.id !== action.id) };
  }
}

function computeStreak(rounds: Round[]): number {
  if (rounds.length === 0) return 0;
  const days = new Set(rounds.map((r) => new Date(r.ts).toDateString()));
  const cursor = new Date();
  let streak = 0;
  // A streak counts consecutive days ending today or yesterday.
  while (days.has(cursor.toDateString())) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    settings: DEFAULT_SETTINGS,
    rounds: [],
  });

  // Load persisted settings + rounds once.
  useEffect(() => {
    (async () => {
      const [s, rounds] = await Promise.all([idb.getSettings(), idb.listRounds()]);
      if (s) dispatch({ type: 'settings', patch: s });
      dispatch({ type: 'rounds', rounds: rounds.sort((a, b) => b.ts - a.ts) });
    })();
  }, []);

  // Persist settings on change.
  useEffect(() => {
    void idb.saveSettings(state.settings);
  }, [state.settings]);

  const value = useMemo<Store>(() => {
    return {
      settings: state.settings,
      rounds: state.rounds,
      streak: computeStreak(state.rounds),
      update: (patch) => dispatch({ type: 'settings', patch }),
      addRound: (round) => dispatch({ type: 'add', round }),
      removeRound: (id) => dispatch({ type: 'remove', id }),
      clearAll: () => {
        dispatch({ type: 'rounds', rounds: [] });
        void idb.clearAll();
      },
      refresh: async () => {
        const rounds = await idb.listRounds();
        dispatch({ type: 'rounds', rounds: rounds.sort((a, b) => b.ts - a.ts) });
      },
    };
  }, [state]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const c = useContext(Ctx);
  if (!c) throw new Error('useStore must be used within StoreProvider');
  return c;
}
