import { useEffect, useState } from 'react';
import type { Round } from '../../types';
import { idb } from '../vault/idb';
import { triggerDownload } from '../vault/download';
import { BRAND, PRICING } from '../../brand';
import { useStore } from '../../state/store';

export function VaultPlayer({
  round,
  onBack,
  onDeleted,
  onUnlock,
}: {
  round: Round;
  onBack: () => void;
  onDeleted?: (id: string) => void;
  onUnlock?: () => void;
}) {
  const { settings } = useStore();
  const pro = settings.pro;
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    let objectUrl: string | null = null;
    (async () => {
      try {
        const blob = await idb.getMedia(round.id);
        if (!blob) {
          setError('Recording not found on this device.');
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      } catch (err) {
        setError('Could not open this recording.');
        console.warn('[vault] player:', err);
      }
    })();
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [round.id]);

  const onExport = async () => {
    const blob = await idb.getMedia(round.id);
    if (!blob) return;
    triggerDownload(blob, `unrushed-${round.topic.replace(/\W+/g, '-').toLowerCase()}.webm`);
  };

  const onShare = async () => {
    const blob = await idb.getMedia(round.id);
    if (!blob || !navigator.share) return;
    const file = new File([blob], `${round.id}.webm`, { type: blob.type });
    try {
      await navigator.share({ files: [file] });
    } catch {
      /* user dismissed */
    }
  };

  const onDelete = async () => {
    await idb.deleteRound(round.id);
    onDeleted?.(round.id);
    onBack();
  };

  return (
    <div className="vplayer">
      <div className="vplayer-top">
        <button type="button" className="textlink" onClick={onBack}>
          ← Back
        </button>
        <span className="vrow-meta">{round.topic}</span>
      </div>

      {url ? (
        <div className="player-frame">
          <video src={url} controls playsInline autoPlay={false} />
          {!pro && <span className="watermark">{BRAND.wordmark}</span>}
        </div>
      ) : (
        <p className="note">{error ?? 'Loading…'}</p>
      )}

      <div className="row">
        {pro && (
          <button type="button" className="btn secondary small" onClick={() => void onExport()}>
            Export
          </button>
        )}
        {pro && typeof navigator.share === 'function' && (
          <button type="button" className="btn secondary small" onClick={() => void onShare()}>
            Share
          </button>
        )}
        {!confirmDel ? (
          <button type="button" className="btn ghost small" onClick={() => setConfirmDel(true)}>
            Delete
          </button>
        ) : (
          <button type="button" className="btn primary small" onClick={() => void onDelete()}>
            Delete for good?
          </button>
        )}
      </div>
      {!pro && (
        <>
          <p className="duration-hint">Watermarked. Pro removes it and unlocks export.</p>
          {onUnlock && (
            <button type="button" className="btn secondary small locked-cta vplayer-unlock" onClick={onUnlock}>
              Unlock Pro — {PRICING.price}
            </button>
          )}
        </>
      )}
    </div>
  );
}
