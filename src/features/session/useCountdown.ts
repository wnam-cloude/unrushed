import { useCallback, useEffect, useRef, useState } from 'react';

// Drift-tolerant countdown using timestamps. Supports pause/resume/end-early.
// The clock only starts running when `active` becomes true (so a timer that is
// mounted ahead of its phase does not burn time in the meantime).
export interface Countdown {
  remaining: number; // ms
  elapsed: number; // ms
  paused: boolean;
  done: boolean;
  pause: () => void;
  resume: () => void;
  endEarly: () => void;
}

export function useCountdown(totalMs: number, onDone: () => void, active: boolean): Countdown {
  const [remaining, setRemaining] = useState(totalMs);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(false);
  const startedRef = useRef(false);
  const startRef = useRef(0);
  const pausedMsRef = useRef(0);
  const pauseAtRef = useRef(0);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setRemaining(0);
    setDone(true);
    onDoneRef.current();
  }, []);

  useEffect(() => {
    if (!active || paused || done) return;
    if (!startedRef.current) {
      startedRef.current = true;
      startRef.current = Date.now();
    }
    const id = window.setInterval(() => {
      const elapsed = Date.now() - startRef.current - pausedMsRef.current;
      const rem = totalMs - elapsed;
      if (rem <= 0) {
        setRemaining(0);
        finish();
      } else {
        setRemaining(rem);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [active, paused, done, totalMs, finish]);

  const pause = useCallback(() => {
    setPaused((p) => {
      if (p || doneRef.current) return p;
      pauseAtRef.current = Date.now();
      return true;
    });
  }, []);

  const resume = useCallback(() => {
    setPaused((p) => {
      if (!p) return p;
      pausedMsRef.current += Date.now() - pauseAtRef.current;
      return false;
    });
  }, []);

  const endEarly = useCallback(() => {
    finish();
  }, [finish]);

  const elapsed = startedRef.current ? Math.max(0, totalMs - remaining) : 0;
  return { remaining, elapsed, paused, done, pause, resume, endEarly };
}

export function fmt(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}
