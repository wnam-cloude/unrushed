import type { Mode } from '../types';

export type Phase = 'idle' | 'prep' | 'speech' | 'paused' | 'done';

export type SessionEvent =
  | { type: 'start'; mode: Mode }
  | { type: 'finish-prep' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'finish' }
  | { type: 'abort' };

export interface SessionState {
  phase: Phase;
  mode: Mode;
}

// Pure transitions. UI owns timing; this defines the legal moves so they can
// be unit-tested without a browser.
export function advance(state: SessionState, event: SessionEvent): Phase {
  switch (event.type) {
    case 'start':
      // deep-research inserts a prep phase; off-the-cuff goes straight to speech
      return event.mode === 'deep-research' ? 'prep' : 'speech';
    case 'finish-prep':
      return state.phase === 'prep' ? 'speech' : state.phase;
    case 'pause':
      return state.phase === 'speech' ? 'paused' : state.phase;
    case 'resume':
      return state.phase === 'paused' ? 'speech' : state.phase;
    case 'finish':
      // end-early or natural completion -> done
      return state.phase === 'speech' || state.phase === 'paused' ? 'done' : state.phase;
    case 'abort':
      return 'idle';
    default:
      return state.phase;
  }
}

export function canFinish(state: SessionState): boolean {
  return state.phase === 'speech' || state.phase === 'paused';
}
