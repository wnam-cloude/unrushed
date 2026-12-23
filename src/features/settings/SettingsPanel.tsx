import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ThemeName } from '../../types';
import { useStore } from '../../state/store';
import { VaultList } from './VaultList';
import { storageEstimate, requestPersistence } from '../vault/idb';

interface Props {
  onClose: () => void;
  onPlay: (r: import('../../types').Round) => void;
}

type Tab = 'practice' | 'plans' | 'data' | 'videos';

export function SettingsPanel({ onClose, onPlay }: Props) {
  const { settings, update, rounds, clearAll, streak } = useStore();
  const [tab, setTab] = useState<Tab>('practice');
  const [usage, setUsage] = useState<{ usage: number; quota: number } | null>(null);

  const loadUsage = () => storageEstimate().then(setUsage);

  return (
    <div className="overlay" role="dialog" aria-modal="true">
      <div className="sheetpanel">
        <header className="panel-head">
          <button className="textlink" onClick={onClose}>
            Back
          </button>
          <nav className="tabs" role="tablist">
            <TabBtn on={tab === 'practice'} set={setTab} t="practice">
              Practice
            </TabBtn>
            <TabBtn on={tab === 'plans'} set={setTab} t="plans">
              Plans
            </TabBtn>
            <TabBtn on={tab === 'data'} set={setTab} t="data">
              Data
            </TabBtn>
            <TabBtn on={tab === 'videos'} set={setTab} t="videos">
              Videos
            </TabBtn>
          </nav>
        </header>

        <div className="panel-body">
          {tab === 'practice' && <PracticeTab settings={settings} update={update} streak={streak} />}
          {tab === 'plans' && <PlansTab />}
          {tab === 'data' && (
            <DataTab usage={usage} onRefresh={loadUsage} rounds={rounds} onClear={clearAll} requestPersistence={requestPersistence} />
          )}
          {tab === 'videos' && <VaultList rounds={rounds} onPlay={onPlay} />}
        </div>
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
  set: (t: Tab) => void;
  t: Tab;
}) {
  return (
    <button role="tab" aria-selected={on} className={on ? 'tab on' : 'tab'} onClick={() => set(t)}>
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
      <div className="group">
        <div className="group-title">Speaking time</div>
        <Slider
          label={`${settings.speechMin} min`}
          min={1}
          max={10}
          value={settings.speechMin}
          onChange={(v) => update({ speechMin: v })}
        />
      </div>
      <div className="group">
        <div className="group-title">Research time</div>
        <Slider
          label={`${settings.researchMin} min`}
          min={1}
          max={60}
          value={settings.researchMin}
          onChange={(v) => update({ researchMin: v })}
        />
      </div>

      <div className="group">
        <div className="group-title">Capture (optional, on this device)</div>
        <Toggle label="Record microphone" on={settings.mic} set={(v) => update({ mic: v, trackers: settings.trackers || v })} />
        <Toggle label="Show camera" on={settings.camera} set={(v) => update({ camera: v, trackers: settings.trackers || v })} />
        <Toggle
          label="Run trackers (voice, words, camera)"
          on={settings.trackers}
          set={(v) => update({ trackers: v })}
        />
      </div>

      <div className="group">
        <div className="group-title">Sound</div>
        <Toggle label="Soft chimes" on={settings.sound} set={(v) => update({ sound: v })} />
      </div>

      <div className="group">
        <div className="group-title">Theme</div>
        <div className="themes">
          {(['calm', 'dusk', 'night'] as ThemeName[]).map((t) => (
            <button
              key={t}
              className={`swatch t-${t} ${settings.theme === t ? 'on' : ''}`}
              onClick={() => update({ theme: t })}
              aria-label={t}
            />
          ))}
        </div>
      </div>

      {streak > 0 && <p className="note center">{streak} {streak === 1 ? 'day' : 'days'} in a row.</p>}
    </div>
  );
}

function PlansTab() {
  return (
    <div className="stack">
      <div className="plan">
        <h3>Everything is unlocked in this preview.</h3>
        <p className="muted">
          One-time plans, watermark removal, and export will arrive in a later update. No account, no
          subscription.
        </p>
      </div>
    </div>
  );
}

function DataTab({
  usage,
  onRefresh,
  rounds,
  onClear,
  requestPersistence,
}: {
  usage: { usage: number; quota: number } | null;
  onRefresh: () => void;
  rounds: import('../../types').Round[];
  onClear: () => void;
  requestPersistence: () => Promise<boolean>;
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
      <div className="group">
        <div className="group-title">Storage on this device</div>
        <p className="rowline">
          {used} <span className="muted">of {quota}</span>
        </p>
        <p className="rowline">
          {rounds.length} rounds · {media} with recording
        </p>
        <button className="btn ghost small" onClick={() => void onRefresh()}>
          Recalculate
        </button>
      </div>
      <div className="group">
        <div className="group-title">Back up</div>
        <p className="muted">Export rounds and recordings to a ZIP, or import a backup.</p>
        <div className="row">
          <button className="btn ghost small" onClick={() => void doExport()}>
            Export ZIP
          </button>
          <button className="btn ghost small" onClick={() => void doImport()}>
            Import ZIP
          </button>
        </div>
        {notice && <p className="note">{notice}</p>}
      </div>
      <div className="group">
        <div className="group-title">Keep storage</div>
        <button className="btn ghost small" onClick={() => void requestPersistence()}>
          Ask device to keep this app
        </button>
      </div>
      <div className="group danger">
        <div className="group-title">Clear</div>
        {!confirm ? (
          <button className="btn ghost small" onClick={() => setConfirm(true)}>
            Clear all local data
          </button>
        ) : (
          <div className="row">
            <button
              className="btn small"
              onClick={() => {
                onClear();
                setConfirm(false);
              }}
            >
              Really clear
            </button>
            <button className="btn ghost small" onClick={() => setConfirm(false)}>
              Keep
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Slider({
  label,
  min,
  max,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="slider">
      <span className="muted">Time</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="mono">{label}</span>
    </label>
  );
}

function Toggle({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <button className={`toggle ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => set(!on)}>
      <span className="tog-track">
        <i />
      </span>
      <span>{label}</span>
    </button>
  );
}

function humanBytes(n: number): string {
  if (!n) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${u[i]}`;
}
