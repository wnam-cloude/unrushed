import { describe, expect, it } from 'vitest';
import { scoreRound } from './scoring';
import type { RoundMetrics } from '../../types';

const noMetrics: RoundMetrics = { voice: null, words: null, camera: null };

const strong: RoundMetrics = {
  voice: { talkRatio: 0.8, pauses: 2, steadiness: 1, samples: 200 },
  words: { wpm: 130, fillerRate: 1, fillers: 2, words: 78, text: 'a b c', model: 'tiny' },
  camera: { framed: 1, gaze: 1, steadiness: 1, sampled: 80 },
};

describe('scoreRound', () => {
  it('returns no score without any metrics', () => {
    const r = scoreRound(noMetrics, 60);
    expect(r.score).toBeNull();
    expect(r.fix).toBeNull();
  });

  it('refuses to score rounds under 5 seconds', () => {
    expect(scoreRound(strong, 3).score).toBeNull();
  });

  it('gives a full score to a clean round', () => {
    const r = scoreRound(strong, 120);
    expect(r.score).toBe(100);
    expect(r.fixKey).toBe('good');
    expect(r.fix).toBeTruthy();
  });

  it('points at fillers when filler rate is high', () => {
    const m: RoundMetrics = {
      ...strong,
      words: { wpm: 130, fillerRate: 9, fillers: 18, words: 78, text: 'uh um like', model: 'tiny' },
    };
    const r = scoreRound(m, 120);
    expect(r.fixKey).toBe('fillers');
  });

  it('points at talk ratio when the round is mostly silence', () => {
    const m: RoundMetrics = {
      ...strong,
      voice: { talkRatio: 0.05, pauses: 40, steadiness: 1, samples: 200 },
    };
    const r = scoreRound(m, 120);
    expect(r.fixKey).toBe('talk');
  });

  it('points at gaze when the face wanders off lens', () => {
    const m: RoundMetrics = {
      ...strong,
      camera: { framed: 1, gaze: 0.1, steadiness: 1, sampled: 80 },
    };
    const r = scoreRound(m, 120);
    expect(r.fixKey).toBe('gaze');
  });

  it('keeps the score within 0..100', () => {
    const m: RoundMetrics = {
      voice: { talkRatio: 0, pauses: 0, steadiness: 0, samples: 10 },
      words: { wpm: 0, fillerRate: 0, fillers: 0, words: 0, text: '', model: 'tiny' },
      camera: { framed: 0, gaze: 0, steadiness: 0, sampled: 10 },
    };
    const r = scoreRound(m, 60);
    expect(r.score!).toBeGreaterThanOrEqual(0);
    expect(r.score!).toBeLessThanOrEqual(100);
  });
});
