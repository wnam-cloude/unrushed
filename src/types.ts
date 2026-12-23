export type Mode = 'off-the-cuff' | 'deep-research';
export type ThemeName = 'calm' | 'dusk' | 'night';

export interface Settings {
  speechMin: number; // 1..10
  researchMin: number; // 1..60
  sound: boolean;
  theme: ThemeName;
  mic: boolean; // record mic audio
  camera: boolean; // record face cam
  trackers: boolean; // run on-device trackers (voice/words/camera)
  pro: boolean; // one-time Pro entitlement (unfreezes trackers, removes watermark, unlocks data)
}

export const DEFAULT_SETTINGS: Settings = {
  speechMin: 2,
  researchMin: 5,
  sound: false,
  theme: 'calm',
  mic: false,
  camera: false,
  trackers: true,
  pro: false,
};

export interface VoiceMetrics {
  talkRatio: number; // 0..1 fraction of time speaking
  pauses: number; // silent pauses detected
  steadiness: number; // 0..1 volume steadiness while speaking
  samples: number;
}

export interface WordsMetrics {
  wpm: number;
  fillerRate: number; // fillers per minute
  fillers: number;
  words: number;
  text: string;
  model: 'tiny' | 'unavailable';
}

export interface CameraMetrics {
  framed: number; // 0..1
  gaze: number; // 0..1 toward lens
  steadiness: number; // 0..1 head stability
  sampled: number;
}

export interface RoundMetrics {
  voice: VoiceMetrics | null;
  words: WordsMetrics | null;
  camera: CameraMetrics | null;
}

export interface Round {
  id: string;
  ts: number;
  mode: Mode;
  category: string;
  topic: string;
  plannedSec: number;
  spokenSec: number;
  captured: boolean;
  metrics: RoundMetrics;
  score: number | null;
  fix: string | null;
  fixKey: string | null;
}

export interface RoundResult {
  round: Round;
  mediaBlob?: Blob;
}
