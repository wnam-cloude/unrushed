import { useEffect, useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { ThemeName } from '../../types';
import { useStore } from '../../state/store';
import { VaultList, HistoryList } from './VaultList';
import { VaultPlayer } from './VaultPlayer';
import { storageEstimate, requestPersistence } from '../vault/idb';
import { PRICING } from '../../brand';
import { LockIcon } from '../pro/LockIcon';
import { purchasePro } from '../pro/purchase';

export type SettingsTab = 'practice' | 'plans' | 'data' | 'videos';

interface Props {
  onClose: () => void;
  initialTab?: SettingsTab;
  initialPlaying?: import('../../types').Round | null;
}

function fmtDuration(sec: number): string {
  const t = Math.max(0, Math.floor(sec));
  const m = Math.floor(t / 60);
  const r = t % 60;
  return m && r ? `${m} min ${r} sec` : m ? `${m} min` : t === 0 ? '0 min' : `${r} sec`;
}

export function SettingsPanel({ onClose, initialTab = 'practice', initialPlaying = null }: Props) {
  const { settings, update, rounds, clearAll, removeRound, streak } = useStore();
  const [tab, setTabState] = useState<SettingsTab>(initialTab);
  const [playing, setPlaying] = useState<import('../../types').Round | null>(initialPlaying);
  const [usage, setUsage] = useState<{ usage: number; quota: number } | null>(null);

  const setTab = (t: SettingsTab) => {
    setPlaying(null);
    setTabState(t);
  };

  useEffect(() => {
    if (tab === 'data' && !playing) void storageEstimate().then(setUsage);
  }, [tab, playing]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const loadUsage = () => storageEstimate().then(setUsage);

  return (
    <div
      className="settings-overlay"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="settings-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="settings-panel-head">
          <h2 className="settings-panel-title" id="settings-title">
            Settings
          </h2>
          <p className="settings-panel-blurb">Timers, capture, plans, and data.</p>
        </header>

        <nav className="tabs" role="tablist">
          <TabBtn on={tab === 'practice' && !playing} set={setTab} t="practice">
            Practice
          </TabBtn>
          <TabBtn on={tab === 'plans' && !playing} set={setTab} t="plans">
            Plans
          </TabBtn>
          <TabBtn on={tab === 'data' && !playing} set={setTab} t="data">
            Data
          </TabBtn>
          <TabBtn on={tab === 'videos' && !playing} set={setTab} t="videos">
            Videos
          </TabBtn>
        </nav>

        <div className="panel-body">
          {playing ? (
            <VaultPlayer
              round={playing}
              onBack={() => setPlaying(null)}
              onDeleted={(id) => {
                removeRound(id);
                setPlaying(null);
              }}
              onUnlock={() => setTab('plans')}
            />
          ) : (
            <>
              {tab === 'practice' && <PracticeTab settings={settings} update={update} streak={streak} />}
              {tab === 'plans' && <PlansTab pro={settings.pro} />}
              {tab === 'data' && (
                <DataTab
                  usage={usage}
                  onRefresh={loadUsage}
                  rounds={rounds}
                  onClear={clearAll}
                  requestPersistence={requestPersistence}
                  pro={settings.pro}
                  onSeePlans={() => setTab('plans')}
                />
              )}
              {tab === 'videos' && <VaultList rounds={rounds} onPlay={setPlaying} />}
            </>
          )}
        </div>

        <button type="button" className="btn primary settings-done" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

function TabBtn({
  children,
  on,
  set,
  t,
}: {
  children: ReactNode;
  on: boolean;
  set: (t: SettingsTab) => void;
  t: SettingsTab;
}) {
  return (
    <button type="button" role="tab" aria-selected={on} className={on ? 'tab is-active' : 'tab'} onClick={() => set(t)}>
      {children}
    </button>
  );
}

function PracticeTab({
  settings,
  update,
  streak,
}: {
  settings: ReturnType<typeof useStore>['settings'];
  update: (p: Partial<import('../../types').Settings>) => void;
  streak: number;
}) {
  return (
    <div className="stack">
      <DurationField
        label="Speech"
        minutes={settings.speechMin}
        min={1}
        max={10}
        onChangeMinutes={(v) => update({ speechMin: v })}
      />
      <DurationField
        label="Research"
        hint="Deep research only"
        minutes={settings.researchMin}
        min={1}
        max={60}
        onChangeMinutes={(v) => update({ researchMin: v })}
      />

      <div>
        <div className="duration-label field-label">Capture</div>
        <Check
          label="Record microphone"
          on={settings.mic}
          set={(v) => update({ mic: v, trackers: settings.trackers || v })}
        />
        <Check
          label="Show camera"
          on={settings.camera}
          set={(v) => update({ camera: v, trackers: settings.trackers || v })}
        />
        <Check label="Run trackers" on={settings.trackers} set={(v) => update({ trackers: v })} />
      </div>

      <div>
        <div className="duration-label field-label">Sound</div>
        <Check label="Sound effects" on={settings.sound} set={(v) => update({ sound: v })} />
      </div>

      <div>
        <div className="duration-label field-label">Theme</div>
        <div className="theme-options">
          {(['calm', 'dusk', 'night'] as ThemeName[]).map((t) => (
            <button
              key={t}
              type="button"
              className={`theme-chip t-${t} ${settings.theme === t ? 'is-active' : ''}`}
              aria-pressed={settings.theme === t}
              onClick={() => update({ theme: t })}
            >
              <i aria-hidden="true" />
              {t === 'calm' ? 'Calm' : t === 'dusk' ? 'Dusk' : 'Night'}
            </button>
          ))}
        </div>
      </div>

      {streak > 0 && (
        <p className="settings-note">
          {streak} {streak === 1 ? 'day' : 'days'} in a row.
        </p>
      )}
    </div>
  );
}

function PlansTab({ pro }: { pro: boolean }) {
  const { update } = useStore();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const pay = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const res = await purchasePro();
    setBusy(false);
    if (res.unlocked) {
      update({ pro: true });
      setConfirm(false);
    } else if (res.external) {
      setNotice('Complete checkout in the new tab.');
    }
  };

  return (
    <>
      <div className="stack">
        <div className={`plan-card ${!pro ? 'is-current' : ''}`}>
          <div className="plan-head">
            <h3>Free</h3>
            {!pro && <span className="plan-badge">Current</span>}
          </div>
          <ul className="plan-list">
            <li>All topics, both modes, and timers</li>
            <li>Opt-in mic and face-cam recording on this device</li>
            <li>Saved recordings (watermarked)</li>
          </ul>
          <p className="plan-note">Trackers are shown but frozen. The value is hidden until unlock.</p>
        </div>

        <div className={`plan-card plan-pro ${pro ? 'is-current' : ''}`}>
          <div className="plan-head">
            <h3>{PRICING.product}</h3>
            <span className="plan-price">
              {PRICING.price}
              <small> one-time</small>
            </span>
          </div>
          <ul className="plan-list">
            <li>Unfreezes Voice, Words, and Camera trackers</li>
            <li>Full overall score for every round</li>
            <li>Removes the watermark from saved videos</li>
            <li>Unlocks full history, export, and backup</li>
          </ul>
          <p className="plan-note">One payment. No subscription, no account.</p>
          {pro ? (
            <p className="plan-active">Unlocked on this device.</p>
          ) : (
            <button type="button" className="btn primary plan-cta" onClick={() => setConfirm(true)}>
              Unlock {PRICING.product} — {PRICING.price}
            </button>
          )}
        </div>
      </div>

      {confirm && !pro && (
        <div
          className="pay-overlay"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirm(false);
          }}
        >
          <div className="pay-panel" role="dialog" aria-modal="true" aria-labelledby="pay-title">
            <div className="pay-icon">
              <LockIcon size={18} />
            </div>
            <h3 id="pay-title">Unlock {PRICING.product}</h3>
            <p className="pay-price">{PRICING.price}</p>
            <p className="pay-line">One-time payment. No subscription, no account.</p>
            <ul className="plan-list">
              <li>Unfrozen trackers and overall score</li>
              <li>No watermark on saved videos</li>
              <li>Full history, export, and backup</li>
            </ul>
            {notice && <p className="duration-hint">{notice}</p>}
            <button type="button" className="btn primary pay-cta" onClick={() => void pay()} disabled={busy}>
              {busy ? 'Working…' : `Pay ${PRICING.price}`}
            </button>
            <button type="button" className="btn ghost" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            {!PRICING.checkoutUrl && <p className="pay-testnote">Test mode — no charge is made in this build.</p>}
          </div>
        </div>
      )}
    </>
  );
}

function DataTab({
  usage,
  onRefresh,
  rounds,
  onClear,
  requestPersistence,
  pro,
  onSeePlans,
}: {
  usage: { usage: number; quota: number } | null;
  onRefresh: () => void;
  rounds: import('../../types').Round[];
  onClear: () => void;
  requestPersistence: () => Promise<boolean>;
  pro: boolean;
  onSeePlans: () => void;
}) {
  const { refresh } = useStore();
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const used = usage ? humanBytes(usage.usage) : '…';
  const quota = usage ? humanBytes(usage.quota) : '—';
  const media = rounds.filter((r) => r.captured).length;

  const doExport = async () => {
    setNotice('Preparing…');
    const { exportBackup } = await import('../vault/exportZip');
    await exportBackup(rounds);
    setNotice(`Exported ${rounds.length} rounds.`);
  };
  const doImport = async () => {
    setNotice('Preparing…');
    const { importFromUI } = await import('../vault/exportZip');
    const n = await importFromUI(async () => {
      await refresh();
      onRefresh();
    });
    setNotice(n > 0 ? `Imported ${n} rounds.` : 'Nothing imported.');
  };

  return (
    <div className="stack">
      <div>
        <div className="duration-label field-label">Storage on this device</div>
        <p className="rowline">
          {used} <span className="muted">of {quota}</span>
        </p>
        <p className="rowline">
          {rounds.length} rounds · {media} with recording
        </p>
        <button type="button" className="btn secondary small" onClick={() => void onRefresh()}>
          Recalculate
        </button>
      </div>

      <div>
        <div className="duration-label field-label">History</div>
        {pro ? (
          <HistoryList rounds={rounds} />
        ) : (
          <Locked
            title={`${rounds.length} ${rounds.length === 1 ? 'round' : 'rounds'} saved on this device`}
            text="Full round history is part of Pro."
            onSeePlans={onSeePlans}
          />
        )}
      </div>

      <div>
        <div className="duration-label field-label">Back up</div>
        {pro ? (
          <>
            <p className="muted">Export rounds and recordings to a ZIP, or import a backup.</p>
            <div className="row">
              <button type="button" className="btn secondary small" onClick={() => void doExport()}>
                Export ZIP
              </button>
              <button type="button" className="btn secondary small" onClick={() => void doImport()}>
                Import ZIP
              </button>
            </div>
            {notice && <p className="duration-hint">{notice}</p>}
          </>
        ) : (
          <Locked title="Export and import" text="Back up or restore your rounds with Pro." onSeePlans={onSeePlans} />
        )}
      </div>

      <div>
        <div className="duration-label field-label">Keep storage</div>
        <button type="button" className="btn secondary small" onClick={() => void requestPersistence()}>
          Ask device to keep this app
        </button>
      </div>

      <div>
        <div className="duration-label field-label danger-label">Clear</div>
        {!confirm ? (
          <button type="button" className="btn secondary small" onClick={() => setConfirm(true)}>
            Clear all local data
          </button>
        ) : (
          <div className="row">
            <button
              type="button"
              className="btn primary small"
              onClick={() => {
                onClear();
                setConfirm(false);
              }}
            >
              Really clear
            </button>
            <button type="button" className="btn secondary small" onClick={() => setConfirm(false)}>
              Keep
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Locked({ title, text, onSeePlans }: { title: string; text: string; onSeePlans: () => void }) {
  return (
    <div className="locked-card">
      <div className="locked-head">
        <LockIcon size={15} />
        <span>{title}</span>
      </div>
      <p className="muted">{text}</p>
      <button type="button" className="btn secondary small locked-cta" onClick={onSeePlans}>
        See plans
      </button>
    </div>
  );
}

function DurationField({
  label,
  hint,
  minutes,
  min,
  max,
  onChangeMinutes,
}: {
  label: string;
  hint?: string;
  minutes: number;
  min: number;
  max: number;
  onChangeMinutes: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="duration-field">
      <div className="duration-head">
        <label className="duration-label" htmlFor={id}>
          {label}
        </label>
        <span className="duration-value" aria-live="polite">
          {fmtDuration(minutes * 60)}
        </span>
      </div>
      <input
        id={id}
        className="duration-slider"
        type="range"
        min={min}
        max={max}
        step={1}
        value={minutes}
        onChange={(e) => onChangeMinutes(Number(e.target.value))}
        aria-valuetext={fmtDuration(minutes * 60)}
      />
      <div className="duration-ends" aria-hidden="true">
        <span>{min} min</span>
        <span>{max} min</span>
      </div>
      {hint && <p className="duration-hint">{hint}</p>}
    </div>
  );
}

function Check({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="settings-check">
      <input id={id} type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}

function humanBytes(n: number): string {
  if (!n) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${u[i]}`;
}
