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
  onOpenPlans: () => void;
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
  onOpenPlans,
  onRoundSaved,
}: Props) {
  const captureWanted = settings.mic || settings.camera;
  const [phase, setPhase] = useState<Phase>(() =>
    captureWanted ? 'permission' : mode === 'deep-research' ? 'prep' : 'speech',
  );
  const [captureOn, setCaptureOn] = useState(settings.mic || settings.camera);
  const [capNote, setCapNote] = useState<string | null>(null);
  const [round, setRound] = useState<Round | null>(null);
  const [wordsPending, setWordsPending] = useState(false);
  const mountedRef = useRef(true);
  const onRoundSavedRef = useRef(onRoundSaved);
  onRoundSavedRef.current = onRoundSaved;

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

  // Continue from the capture-permission step. Deep research still gets its
  // prep timer first; off-the-cuff goes straight into speech.
  const afterPermission = (allowCapture: boolean) => {
    if (!allowCapture) setCaptureOn(false);
    if (mode === 'deep-research') setPhase('prep');
    else beginSpeech();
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
    metrics.camera = settings.camera && settings.trackers ? camSum : null;

    // The on-device ASR pass (Words) runs in the background so the win screen
    // appears immediately; the round is upserted when transcription finishes.
    const wantWords = settings.trackers && !!blob;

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
    setWordsPending(wantWords);
    setPhase('done');

    if (wantWords && blob) {
      const spokenMin = elapsedSec / 60;
      void trackWords(blob, spokenMin).then(async (words) => {
        const metrics2: Round['metrics'] = { ...metrics, words };
        const res2 = scoreRound(metrics2, elapsedSec);
        const r2: Round = { ...r, metrics: metrics2, score: res2.score, fix: res2.fix, fixKey: res2.fixKey };
        try {
          await idb.saveRound(r2);
        } catch (err) {
          console.warn('[vault] words update save failed:', err);
        }
        onRoundSavedRef.current(r2);
        if (mountedRef.current) {
          setRound(r2);
          setWordsPending(false);
        }
      });
    }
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
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      void recorderRef.current?.stop().catch(() => {});
      camSamplerRef.current?.stop();
      if (camRef.current) camRef.current.srcObject = null;
    };
  }, []);

  const speechProgress = Math.min(1, Math.max(0, 1 - speechCd.remaining / speechMs));
  const prepProgress = Math.min(1, Math.max(0, 1 - prepCd.remaining / prepMs));
  const stageHits = speechCd.done
    ? 3
    : speechCd.remaining >= (speechMs * 2) / 3
      ? 3
      : speechCd.remaining >= speechMs / 3
        ? 2
        : 1;
  const showCam = captureOn && settings.camera && (phase === 'speech' || phase === 'analyzing');

  return (
    <main className="page session">
      <div className="atmosphere" aria-hidden="true" />
      <header className="brand">
        <p className="brand-mark">{BRAND.wordmark}</p>
      </header>

      <video
        ref={camRef}
        className="cam-preview"
        muted
        playsInline
        style={{ display: showCam ? 'block' : 'none' }}
      />

      {phase === 'permission' && (
        <div className="timer-overlay" role="dialog" aria-modal="true" aria-label="Ready to record">
          <div className="timer-overlay-inner">
            <p className="timer-topic">{topic.prompt.t}</p>
            <p className="timer-status">
              {[settings.mic && 'Microphone', settings.camera && 'Camera'].filter(Boolean).join(' and ')} will be
              recorded this round.
            </p>
            <p className="timer-next">Saved only on this device.</p>
            <div className="timer-actions">
              <button type="button" className="btn primary" onClick={() => afterPermission(true)}>
                Continue
              </button>
              <button type="button" className="btn ghost" onClick={() => afterPermission(false)}>
                Not now
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'prep' && (
        <div className="timer-overlay is-research" role="dialog" aria-modal="true" aria-label="Research timer">
          <div className="timer-overlay-inner">
            <p className="timer-topic">{topic.prompt.t}</p>
            <p className="timer-phase">Researching</p>
            <div className="timer-ring" style={{ '--p': prepProgress } as CSSProperties} role="timer">
              <span className="timer-digits">{fmt(prepCd.remaining)}</span>
            </div>
            <p className="timer-status" aria-live="polite">
              Research.
            </p>
            <p className="timer-next">Up next: {fmt(speechMs)} to speak.</p>
            <div className="timer-actions">
              <button type="button" className="btn primary" onClick={prepCd.endEarly}>
                Done researching
              </button>
              <button type="button" className="btn ghost" onClick={onExit}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'speech' && (
        <div className="timer-overlay is-live" role="dialog" aria-modal="true" aria-label="Speech timer">
          <div className="timer-overlay-inner">
            <p className="timer-topic">{topic.prompt.t}</p>
            {mode === 'off-the-cuff' && (
              <ol className="speech-stages" aria-label="Speech arc">
                {['What?', 'So what?', 'Now what?'].map((label, i) => (
                  <li key={label} className={`speech-stage ${i < stageHits ? 'is-hit' : 'is-pending'}`}>
                    <span className="speech-stage-label">{label}</span>
                  </li>
                ))}
              </ol>
            )}
            <div className="timer-ring" style={{ '--p': speechProgress } as CSSProperties} role="timer">
              <span className="timer-digits">{fmt(speechCd.remaining)}</span>
            </div>
            <p className="timer-status" aria-live="polite">
              {speechCd.paused ? 'Paused.' : 'Speak.'}
            </p>
            {capNote && <p className="timer-next">{capNote}</p>}
            <div className="timer-actions">
              <button
                type="button"
                className="btn primary"
                onClick={() => (speechCd.paused ? speechCd.resume() : speechCd.pause())}
                disabled={speechCd.done}
              >
                {speechCd.paused ? 'Resume' : 'Pause'}
              </button>
              <button type="button" className="btn secondary" onClick={() => finishRef.current()}>
                Finish early
              </button>
              <button type="button" className="btn ghost" onClick={onExit}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'analyzing' && (
        <div className="timer-overlay is-live" role="dialog" aria-modal="true" aria-label="Analyzing">
          <div className="timer-overlay-inner">
            <p className="timer-topic">{topic.prompt.t}</p>
            <p className="timer-status">Reading your round…</p>
          </div>
        </div>
      )}

      {phase === 'done' && round && (
        <WinScreen
          round={round}
          streak={streak}
          analyzing={false}
          pro={settings.pro}
          wordsPending={wordsPending}
          onAgain={() => {
            if (camRef.current) camRef.current.srcObject = null;
            onAgain();
          }}
          onNewTopic={onNewTopic}
          onExit={onExit}
          onPlay={() => onPlay(round)}
          onOpenPlans={onOpenPlans}
        />
      )}
      {phase === 'done' && !round && <p className="note">No round was saved.</p>}
    </main>
  );
}
