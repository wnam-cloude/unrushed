import { describe, expect, it } from 'vitest';
import { advance, canFinish } from './sessionMachine';
import type { SessionState } from './sessionMachine';

const s = (phase: SessionState['phase'], mode: SessionState['mode'] = 'off-the-cuff'): SessionState => ({
  phase,
  mode,
});

describe('session machine', () => {
  it('starts off-the-cuff straight into speech', () => {
    expect(advance(s('idle'), { type: 'start', mode: 'off-the-cuff' })).toBe('speech');
  });

  it('starts deep-research with a prep phase', () => {
    expect(advance(s('idle'), { type: 'start', mode: 'deep-research' })).toBe('prep');
  });

  it('prep finishes into speech', () => {
    expect(advance(s('prep'), { type: 'finish-prep' })).toBe('speech');
    expect(advance(s('speech'), { type: 'finish-prep' })).toBe('speech'); // no-op elsewhere
  });

  it('pauses and resumes only during speech', () => {
    expect(advance(s('speech'), { type: 'pause' })).toBe('paused');
    expect(advance(s('paused'), { type: 'resume' })).toBe('speech');
    expect(advance(s('idle'), { type: 'pause' })).toBe('idle');
    expect(advance(s('prep'), { type: 'resume' })).toBe('prep');
  });

  it('finishes early from speech or paused, aborts to idle', () => {
    expect(advance(s('speech'), { type: 'finish' })).toBe('done');
    expect(advance(s('paused'), { type: 'finish' })).toBe('done');
    expect(advance(s('idle'), { type: 'finish' })).toBe('idle');
    expect(advance(s('done'), { type: 'abort' })).toBe('idle');
  });

  it('canFinish only in speaking phases', () => {
    expect(canFinish(s('speech'))).toBe(true);
    expect(canFinish(s('paused'))).toBe(true);
    expect(canFinish(s('prep'))).toBe(false);
    expect(canFinish(s('idle'))).toBe(false);
    expect(canFinish(s('done'))).toBe(false);
  });
});
