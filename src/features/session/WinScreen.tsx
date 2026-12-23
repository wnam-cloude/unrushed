import type { Round } from '../../types';
import { IS_PRO } from '../../brand';
import { fmt } from './useCountdown';

interface Props {
  round: Round;
  streak: number;
  analyzing: boolean;
  onAgain: () => void;
  onNewTopic: () => void;
  onPlay: () => void;
}

export function WinScreen({ round, streak, analyzing, onAgain, onNewTopic, onPlay }: Props) {
  const m = round.metrics;
  const hasMedia = round.captured;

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
          value={
            m.voice
              ? `${Math.round(m.voice.talkRatio * 100)}% talking`
              : m.words && m.words.model === 'tiny'
                ? `${Math.round(m.words.wpm)} wpm`
                : 'Off'
          }
          sub={
            m.voice
              ? `${m.voice.pauses} pauses · steady ${Math.round(m.voice.steadiness * 100)}`
              : 'Enable in Settings for voice tracking'
          }
          show={!!m.voice || (m.words?.model === 'tiny' && !m.camera)}
        />
        <TrackerCard
          label="Words"
          value={
            m.words && m.words.model === 'tiny'
              ? `${Math.round(m.words.wpm)} wpm`
              : m.words
                ? 'Not available on this device'
                : 'Off'
          }
          sub={
            m.words && m.words.model === 'tiny'
              ? `${m.words.fillers} fillers · ${m.words.fillerRate.toFixed(1)}/min`
              : m.words
                ? 'On-device ASR could not run here'
                : 'Enable in Settings for word tracking'
          }
          show={!!m.words}
        />
        <TrackerCard
          label="Camera"
          value={m.camera ? `${Math.round(m.camera.framed * 100)}% in frame` : 'Off'}
          sub={
            m.camera
              ? `gaze ${Math.round(m.camera.gaze * 100)} · steady ${Math.round(m.camera.steadiness * 100)}`
              : 'Enable camera in Settings for face tracking'
          }
          show={!!m.camera}
        />
      </div>

      {round.score !== null && (
        <div className="score">
          <span className="score-num">{round.score}</span>
          <span className="score-cap">Overall</span>
        </div>
      )}

      <p className="fix">{analyzing ? 'Reading your recording…' : round.fix}</p>

      <div className="win-actions">
        <button type="button" className="btn primary" onClick={onNewTopic}>
          New topic
        </button>
        <button type="button" className="btn secondary" onClick={onAgain}>
          Again
        </button>
      </div>
      {hasMedia && (
        <button type="button" className="btn ghost win-play" onClick={onPlay}>
          Play recording
        </button>
      )}
      {!IS_PRO && <p className="watermark-note">Watermarked preview</p>}
    </section>
  );
}

function TrackerCard({
  label,
  value,
  sub,
  show,
}: {
  label: string;
  value: string;
  sub: string;
  show: boolean;
}) {
  return (
    <div className="tcard" data-show={show}>
      <span className="tlabel">{label}</span>
      <span className="tvalue">{value}</span>
      <span className="tsub">{sub}</span>
    </div>
  );
}
