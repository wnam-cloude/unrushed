import type { Round } from '../../types';
import { fmt } from '../session/useCountdown';

export function VaultList({ rounds, onPlay }: { rounds: Round[]; onPlay: (r: Round) => void }) {
  const withMedia = rounds.filter((r) => r.captured);
  const rest = rounds.filter((r) => !r.captured);

  return (
    <div className="stack">
      <div className="group">
        <div className="group-title">Recordings</div>
        {withMedia.length === 0 && <p className="muted">No recordings yet. Turn on capture in Practice.</p>}
        {withMedia.map((r) => (
          <button key={r.id} className="vrow" onClick={() => onPlay(r)}>
            <span className="vrow-topic">{r.topic}</span>
            <span className="vrow-meta">
              {new Date(r.ts).toLocaleDateString()} · {fmt(r.spokenSec * 1000)}
            </span>
          </button>
        ))}
      </div>
      {rest.length > 0 && (
        <div className="group">
          <div className="group-title">Rounds without recording</div>
          {rest.slice(0, 20).map((r) => (
            <div key={r.id} className="vrow static">
              <span className="vrow-topic">{r.topic}</span>
              <span className="vrow-meta">
                {new Date(r.ts).toLocaleDateString()} · {fmt(r.spokenSec * 1000)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
