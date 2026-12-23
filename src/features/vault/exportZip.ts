import JSZip from 'jszip';
import type { Round } from '../../types';
import { idb } from './idb';
import { triggerDownload } from './download';

const ZIP_NAME = 'unrushed-backup.zip';

export async function exportBackup(rounds: Round[]): Promise<void> {
  const zip = new JSZip();
  for (const r of rounds) {
    zip.file(`rounds/${r.id}.json`, JSON.stringify(r, null, 2));
    const blob = await idb.getMedia(r.id);
    if (blob) {
      zip.file(`media/${r.id}.webm`, blob);
    }
  }
  zip.file(
    'index.json',
    JSON.stringify(
      {
        app: 'unrushed',
        version: 1,
        exported: new Date().toISOString(),
        rounds: rounds.map((r) => r.id),
      },
      null,
      2,
    ),
  );
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, ZIP_NAME);
}

export async function importBackup(file: File): Promise<{ imported: number }> {
  const zip = await JSZip.loadAsync(file);
  const index = zip.file('index.json');
  const ids: string[] = index ? JSON.parse(await index.async('string')).rounds ?? [] : [];
  let imported = 0;
  for (const id of ids.length ? ids : Object.keys(zip).filter((k) => k.startsWith('rounds/')).map((k) => k.replace('rounds/', '').replace('.json', ''))) {
    const rf = zip.file(`rounds/${id}.json`);
    if (!rf) continue;
    const round = JSON.parse(await rf.async('string')) as Round;
    const mf = zip.file(`media/${id}.webm`);
    const media = mf ? await mf.async('blob') : undefined;
    await idb.importRound(round, media);
    imported++;
  }
  return { imported };
}

// Reads a ZIP from a file picker and imports it. Returns the number imported.
export function importFromUI(onDone: () => void | Promise<void>): Promise<number> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/zip,.zip';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) {
        resolve(0);
        return;
      }
      try {
        const { imported } = await importBackup(f);
        await onDone();
        resolve(imported);
      } catch {
        resolve(0);
      }
    };
    input.click();
  });
}
