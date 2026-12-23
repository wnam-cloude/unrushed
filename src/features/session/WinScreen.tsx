import type { Round } from '../../types';
import { PRICING } from '../../brand';
import { fmt } from './useCountdown';
import { LockIcon } from '../pro/LockIcon';

interface Props {
  round: Round;
  streak: number;
  analyzing: boolean;
  pro: boolean;
  wordsPending?: boolean;
  onAgain: () => void;
  onNewTopic: () => void;
  onExit: () => void;
  onPlay: () => void;
  onOpenPlans: () => void;
}

export function WinScreen({
  round,
  streak,
  analyzing,
  pro,
  wordsPending = false,
  onAgain,
  onNewTopic,
  onExit,
  onPlay,
  onOpenPlans,
}: Props) {
  const m = round.metrics;
  const hasMedia = round.captured;
  const locked = !pro;
  const wordsReady = !!m.words && m.words.model === 'tiny';

  return (
    <section className="win">
      <p className="win-eyebrow">Round complete</p>
      <h2 className="win-time">You spoke for {fmt(round.spokenSec * 1000)}.</h2>
      <p className="win-topic">{round.topic}</p>
      {streak > 0 && (
        <p className="win-streak">
          {streak} {streak === 1 ? 'day' : 'days'} in a row.
        </p>
      )}

      <div className="trackers">
        <TrackerCard
          label="Voice"
          placeholder="84%"
          active={!!m.voice}
          locked={locked}
          value={m.voice ? `${Math.round(m.voice.talkRatio * 100)}% talking` : ''}
          sub={
            m.voice
              ? `${m.voice.pauses} pauses · steady ${Math.round(m.voice.steadiness * 100)}`
              : ''
          }
          offValue="Off"
          offSub="Enable mic in Settings for voice tracking"
        />
        <TrackerCard
          label="Words"
          placeholder="128 wpm"
          active={wordsReady}
          pending={wordsPending}
          locked={locked}
          value={wordsReady ? `${Math.round(m.words!.wpm)} wpm` : ''}
          sub={
            wordsReady
              ? `${m.words!.fillers} fillers · ${m.words!.fillerRate.toFixed(1)}/min`
              : ''
          }
          offValue={m.words ? 'Not available' : 'Off'}
          offSub={m.words ? 'On-device ASR could not run here' : 'Enable mic in Settings for word tracking'}
        />
        <TrackerCard
          label="Camera"
          placeholder="91%"
          active={!!m.camera}
          locked={locked}
          value={m.camera ? `${Math.round(m.camera.framed * 100)}% in frame` : ''}
          sub={
            m.camera
              ? `gaze ${Math.round(m.camera.gaze * 100)} · steady ${Math.round(m.camera.steadiness * 100)}`
              : ''
          }
          offValue="Off"
          offSub="Enable camera in Settings for face tracking"
        />
      </div>

      {round.score !== null &&
        (locked ? (
          <div className="score is-locked">
            <span className="score-num score-locked" aria-hidden="true">
              87
            </span>
            <span className="score-cap">
              <LockIcon size={11} /> Overall
            </span>
          </div>
        ) : (
          <div className="score">
            <span className="score-num">{round.score}</span>
            <span className="score-cap">Overall</span>
          </div>
        ))}

      <p className="fix">{analyzing ? 'Reading your recording…' : round.fix}</p>

      <div className="win-actions">
        <button type="button" className="btn primary" onClick={onNewTopic}>
          New topic
        </button>
        <button type="button" className="btn secondary" onClick={onAgain}>
          Again
        </button>
      </div>
      <div className="win-links">
        {hasMedia && (
          <button type="button" className="btn ghost" onClick={onPlay}>
            Play recording
          </button>
        )}
        <button type="button" className="btn ghost" onClick={onExit}>
          Back to topics
        </button>
      </div>
      {locked && (m.voice || wordsReady || wordsPending || m.camera || round.score !== null || hasMedia) && (
        <button type="button" className="btn secondary win-unlock" onClick={onOpenPlans}>
          <LockIcon size={14} /> Unlock {PRICING.product} — {PRICING.price}
        </button>
      )}
    </section>
  );
}

function TrackerCard({
  label,
  value,
  sub,
  active,
  locked,
  placeholder,
  pending = false,
  offValue,
  offSub,
}: {
  label: string;
  value: string;
  sub: string;
  active: boolean;
  locked: boolean;
  placeholder: string;
  pending?: boolean;
  offValue: string;
  offSub: string;
}) {
  if (locked && (active || pending)) {
    return (
      <div className="tcard is-locked">
        <span className="tlabel">{label}</span>
        <span className="tvalue tvalue-locked" aria-hidden="true">
          {placeholder}
        </span>
        <span className="tsub tsub-lock">
          <LockIcon size={10} /> Unlock to view
        </span>
      </div>
    );
  }
  if (pending) {
    return (
      <div className="tcard is-pending">
        <span className="tlabel">{label}</span>
        <span className="tvalue">Reading…</span>
        <span className="tsub">On-device transcription</span>
      </div>
    );
  }
  if (!active) {
    return (
      <div className="tcard" data-show="false">
        <span className="tlabel">{label}</span>
        <span className="tvalue">{offValue}</span>
        <span className="tsub">{offSub}</span>
      </div>
    );
  }
  return (
    <div className="tcard">
      <span className="tlabel">{label}</span>
      <span className="tvalue">{value}</span>
      <span className="tsub">{sub}</span>
    </div>
  );
}
