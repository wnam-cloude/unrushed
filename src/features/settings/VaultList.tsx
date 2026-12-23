import type { Round } from '../../types';
import { fmt } from '../session/useCountdown';

// Saved videos: recordings that exist on this device (playable free, with a
// watermark overlay; Pro removes it).
export function VaultList({ rounds, onPlay }: { rounds: Round[]; onPlay: (r: Round) => void }) {
  const withMedia = rounds.filter((r) => r.captured);

  return (
    <div className="stack">
      <div>
        <div className="duration-label field-label">Saved videos</div>
        {withMedia.length === 0 && <p className="muted">No recordings yet. Turn on the mic or camera in Practice, then finish a round.</p>}
        {withMedia.map((r) => (
          <button type="button" key={r.id} className="vrow" onClick={() => onPlay(r)}>
            <span className="vrow-topic">{r.topic}</span>
            <span className="vrow-meta">
              {new Date(r.ts).toLocaleDateString()} · {fmt(r.spokenSec * 1000)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// Full round history (Pro). Shows every saved round with its overall score.
export function HistoryList({ rounds }: { rounds: Round[] }) {
  if (rounds.length === 0) {
    return <p className="muted">No rounds yet.</p>;
  }
  return (
    <div className="history">
      {rounds.map((r) => (
        <div key={r.id} className="hrow">
          <div className="hrow-main">
            <span className="hrow-topic">{r.topic}</span>
            <span className="hrow-meta">
              {new Date(r.ts).toLocaleDateString()} · {fmt(r.spokenSec * 1000)} · {r.captured ? 'recorded' : 'no recording'}
            </span>
          </div>
          <span className="hrow-score">{r.score !== null ? r.score : '—'}</span>
        </div>
      ))}
    </div>
  );
}
