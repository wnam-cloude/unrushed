import type { RoundMetrics } from '../../types';

export interface ScoreResult {
  score: number | null;
  fix: string | null;
  fixKey: string | null;
  notes: string[];
}

// One optional overall score plus one actionable fix, all computed from
// locally measured metrics. No LLM. Gating later is display-only.
export function scoreRound(m: RoundMetrics, spokenSec: number): ScoreResult {
  const notes: string[] = [];
  const hasAny = m.voice || m.words || m.camera;
  if (!hasAny || spokenSec < 5) {
    return { score: null, fix: null, fixKey: null, notes: ['Not enough data this round.'] };
  }

  // Gather available dimensions with weights.
  type Dim = { key: string; value: number; weight: number; note?: string };
  const dims: Dim[] = [];

  if (m.voice) {
    const v = m.voice;
    dims.push({ key: 'talk', value: clamp01(v.talkRatio / 0.7), weight: 20, note: 'You spoke for most of the round.' });
    dims.push({ key: 'steady', value: clamp01(v.steadiness), weight: 10, note: 'Your volume stayed even.' });
  }
  if (m.words && m.words.model === 'tiny') {
    const w = m.words;
    // Pace: ideal 100-160 wpm.
    const pace = w.wpm <= 0 ? 0 : 1 - Math.min(1, Math.abs(w.wpm - 130) / 90);
    dims.push({ key: 'pace', value: clamp01(pace), weight: 20, note: 'Your pace was in a comfortable range.' });
    const fill = w.fillerRate <= 0 ? 1 : Math.max(0, 1 - (w.fillerRate - 2) / 6);
    dims.push({ key: 'fillers', value: clamp01(fill), weight: 20, note: 'Few filler words slipped in.' });
  }
  if (m.camera) {
    const c = m.camera;
    dims.push({ key: 'framed', value: c.framed, weight: 10, note: 'You stayed in frame.' });
    dims.push({ key: 'gaze', value: c.gaze, weight: 10, note: 'You looked toward the lens.' });
    dims.push({ key: 'headsteady', value: c.steadiness, weight: 10, note: 'Your head stayed steady.' });
  }

  const totalWeight = dims.reduce((a, d) => a + d.weight, 0);
  const weighted = dims.reduce((a, d) => a + d.value * d.weight, 0);
  const score = Math.round((weighted / totalWeight) * 100);

  // Pick the single largest actionable lever.
  const weakest = [...dims].sort((a, b) => a.value - b.value)[0];
  let fix: string | null = null;
  let fixKey: string | null = null;
  if (weakest && weakest.value < 0.75) {
    const w = m.words;
    switch (weakest.key) {
      case 'fillers':
        fix = 'When a word will not come, try pausing instead of filling. Aim for one short pause.';
        fixKey = 'fillers';
        break;
      case 'pace':
        fix = w && w.wpm > 150 ? 'You are rushing. Slow down and let one idea finish before the next starts.' : 'Open with one simple point so the pace can settle.';
        fixKey = 'pace';
        break;
      case 'talk':
        fix = 'You had a lot of quiet time. Try opening with one simple point.';
        fixKey = 'talk';
        break;
      case 'gaze':
        fix = 'Keep your eyes toward the lens for most of the round.';
        fixKey = 'gaze';
        break;
      case 'framed':
        fix = 'Move so the camera catches your face for the whole round.';
        fixKey = 'framed';
        break;
      case 'headsteady':
        fix = 'Plant your shoulders and let your head move less.';
        fixKey = 'headsteady';
        break;
      case 'steady':
        fix = 'Let your volume stay even — not too soft, not too loud.';
        fixKey = 'steady';
        break;
      default:
        fix = null;
    }
  }
  if (!fix) {
    fix = 'A good round. Hold this pace and make the next one a little longer.';
    fixKey = 'good';
  }

  return { score, fix, fixKey, notes: dims.filter((d) => d.note && d.value > 0.7).slice(0, 3).map((d) => d.note as string) };
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}
