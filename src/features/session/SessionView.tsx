import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Mode, Round, Settings, VoiceMetrics } from '../../types';
import type { TopicSelection } from '../main/MainPage';
import { useCountdown, fmt } from './useCountdown';
import { startRecorder } from '../capture/recorder';
import type { Recorder } from '../capture/recorder';
import { trackVoice } from '../trackers/voice';
import { trackWords } from '../trackers/words';
import { startCameraTracker } from '../trackers/camera';
import type { CameraSampler } from '../trackers/camera';
import { scoreRound } from '../trackers/scoring';
import { idb, requestPersistence } from '../vault/idb';
import { playStart, playEnd } from '../../audio/sfx';
import { WinScreen } from './WinScreen';
import { BRAND } from '../../brand';

type Phase = 'permission' | 'prep' | 'speech' | 'analyzing' | 'done';

interface Props {
  topic: TopicSelection;
  mode: Mode;
  settings: Settings;
  streak: number;
  onExit: () => void;
  onAgain: () => void;
  onNewTopic: () => void;
  onPlay: (r: Round) => void;
  onRoundSaved: (r: Round) => void;
}

export function SessionView({
  topic,
  mode,
  settings,
  streak,
  onExit,
  onAgain,
  onNewTopic,
  onPlay,
  onRoundSaved,
}: Props) {
  const captureWanted = settings.mic || settings.camera;
  const [phase, setPhase] = useState<Phase>(() =>
    captureWanted ? 'permission' : mode === 'deep-research' ? 'prep' : 'speech',
  );
  const [captureOn, setCaptureOn] = useState(settings.mic || settings.camera);
  const [capNote, setCapNote] = useState<string | null>(null);
  const [round, setRound] = useState<Round | null>(null);

  const speechMs = settings.speechMin * 60_000;
  const prepMs = settings.researchMin * 60_000;

  const recorderRef = useRef<Recorder | null>(null);
  const camRef = useRef<HTMLVideoElement | null>(null);
  const camSamplerRef = useRef<CameraSampler | null>(null);
  const voiceRef = useRef<Promise<VoiceMetrics | null> | null>(null);
  const cancelRef = useRef(false);
  const finishRef = useRef<() => void>(() => {});
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;

  const beginSpeech = () => {
    playStart(settings.sound);
    cancelRef.current = false;
    setPhase('speech');
  };

  async function finish() {
    if (phaseRef.current === 'analyzing' || phaseRef.current === 'done') return;
    playEnd(settings.sound);
    cancelRef.current = true;
    camSamplerRef.current?.pause();
    setPhase('analyzing');

    const elapsedSec = Math.max(1, Math.round(speechCd.elapsed / 1000));

    // Stop the recorder -> keep the blob even if the quota later fails.
    const blob = recorderRef.current ? await recorderRef.current.stop() : null;
    const camSampler = camSamplerRef.current;
    camSampler?.stop();
    camSamplerRef.current = null;
    recorderRef.current = null;
    // stop() only halts sampling; the accumulated samples are still valid.
    const camSum = camSampler ? camSampler.metrics() : null;

    const metrics: Round['metrics'] = { voice: null, words: null, camera: null };

    if (settings.trackers && settings.mic) {
      metrics.voice = await (voiceRef.current ?? null);
      voiceRef.current = null;
    }
    const words = settings.trackers && blob ? await trackWords(blob, settings.speechMin) : null;
    metrics.words = words;
    metrics.camera = settings.camera && settings.trackers ? camSum : null;

    const res = scoreRound(metrics, elapsedSec);

    const r: Round = {
      id: crypto.randomUUID(),
      ts: Date.now(),
      mode,
      category: topic.category.label,
      topic: topic.prompt.t,
      plannedSec: settings.speechMin * 60,
      spokenSec: elapsedSec,
      captured: !!blob,
      metrics,
      score: res.score,
      fix: res.fix,
      fixKey: res.fixKey,
    };

    // Metadata first, so a quota failure never loses the round.
    try {
      await idb.saveRound(r);
      if (blob) {
        await requestPersistence().catch(() => {});
        try {
          await idb.saveMedia(r.id, blob);
        } catch (err) {
          console.warn('[vault] media save failed (quota?):', err);
          r.captured = false;
        }
      }
    } catch (err) {
      console.warn('[vault] save failed:', err);
    }

    setRound(r);
    onRoundSaved(r);
    setPhase('done');
  }
  finishRef.current = finish;

  // The timers only run while their phase is live.
  const speechCd = useCountdown(speechMs, () => finishRef.current(), phase === 'speech');
  const prepCd = useCountdown(prepMs, () => setPhase('speech'), phase === 'prep');

  // When capture is enabled and the speech phase begins, open devices and
  // start the live trackers.
  useEffect(() => {
    if (phase !== 'speech' || !captureOn) return;
    let disposed = false;

    (async () => {
      try {
        const rec = await startRecorder({ camera: settings.camera, mic: settings.mic });
        if (disposed) {
          await rec.stop();
          return;
        }
        recorderRef.current = rec;
        const stream = rec.stream;

        if (settings.camera && settings.trackers && camRef.current) {
          camRef.current.srcObject = stream;
          await camRef.current.play().catch(() => {});
          camSamplerRef.current = await startCameraTracker(camRef.current, 4);
        }
        if (settings.mic && settings.trackers) {
          voiceRef.current = trackVoice(stream, speechMs, cancelRef).catch(() => null);
        }
      } catch (err) {
        console.warn('[capture] failed:', err);
        if (!disposed) setCapNote('Microphone or camera unavailable — the round continues without recording.');
      }
    })();

    return () => {
      disposed = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, captureOn]);

  // Pausing the round also pauses the recording and face tracking.
  useEffect(() => {
    if (phase !== 'speech') return;
    if (speechCd.paused) {
      recorderRef.current?.pause();
      camSamplerRef.current?.pause();
    } else {
      recorderRef.current?.resume();
      camSamplerRef.current?.resume();
    }
  }, [speechCd.paused, phase]);

  // If the user leaves mid-round, stop devices and drop the round.
  useEffect(() => {
    return () => {
      void recorderRef.current?.stop().catch(() => {});
      camSamplerRef.current?.stop();
      if (camRef.current) camRef.current.srcObject = null;
    };
  }, []);

  const pct = (ms: number, total: number) => `${Math.min(100, Math.max(0, 100 - (ms / total) * 100))}%`;

  return (
    <div className="session">
      <header className="topbar">
        <button className="textlink" onClick={onExit}>
          {BRAND.wordmark}
        </button>
      </header>

      <video
        ref={camRef}
        className="camvid"
        muted
        playsInline
        style={{ display: captureOn && settings.camera ? 'block' : 'none' }}
      />

      {phase === 'permission' && (
        <div className="sheet">
          <h2 className="sheet-title">{topic.prompt.t}</h2>
          <p className="sheet-sub">
            {[settings.mic && 'Microphone', settings.camera && 'Camera'].filter(Boolean).join(' and ')} will be
            recorded this round. Saved only on this device.
          </p>
          <div className="row">
            <button className="btn" onClick={beginSpeech}>
              Continue
            </button>
            <button
              className="btn ghost"
              onClick={() => {
                setCaptureOn(false);
                beginSpeech();
              }}
            >
              Not now
            </button>
          </div>
        </div>
      )}

      {phase === 'prep' && (
        <div className="prep">
          <h2 className="sheet-title">{topic.prompt.t}</h2>
          <div className="scaffold">
            <p className="scaffold-q">What?</p>
            <p className="scaffold-hint">What is going on here?</p>
            <p className="scaffold-q">So what?</p>
            <p className="scaffold-hint">Why does it matter to you?</p>
            <p className="scaffold-q">Now what?</p>
            <p className="scaffold-hint">What would you do next?</p>
          </div>
          <div className="timewrap">
            <div className="timerbar" style={{ '--pct': pct(prepCd.remaining, prepMs) } as CSSProperties}>
              <i />
            </div>
            <span className="mono time">{fmt(prepCd.remaining)}</span>
          </div>
          <button className="btn ghost small" onClick={prepCd.endEarly}>
            Start speaking
          </button>
        </div>
      )}

      {phase === 'speech' && (
        <div className="prep">
          <h2 className="sheet-title">{topic.prompt.t}</h2>
          <p className="sheet-sub">Out loud. No notes. Take your time.</p>
          {capNote && <p className="note">{capNote}</p>}
          <div className="timewrap">
            <div
              className="timerbar"
              style={{ '--pct': pct(speechCd.remaining, speechMs) } as CSSProperties}
            >
              <i />
            </div>
            <span className="mono time">{fmt(speechCd.remaining)}</span>
          </div>
          <div className="row">
            <button
              className="btn ghost small"
              onClick={() => (speechCd.paused ? speechCd.resume() : speechCd.pause())}
              disabled={speechCd.done}
            >
              {speechCd.paused ? 'Resume' : 'Pause'}
            </button>
            <button className="btn textbtn small" onClick={() => finishRef.current()}>
              End
            </button>
          </div>
        </div>
      )}

      {phase === 'analyzing' && (
        <div className="centered">
          <p className="sheet-sub">Reading your round…</p>
        </div>
      )}

      {phase === 'done' && round && (
        <WinScreen
          round={round}
          streak={streak}
          analyzing={false}
          onAgain={() => {
            if (camRef.current) camRef.current.srcObject = null;
            onAgain();
          }}
          onNewTopic={onNewTopic}
          onPlay={() => onPlay(round)}
        />
      )}
      {phase === 'done' && !round && <p className="note">No round was saved.</p>}
    </div>
  );
}
