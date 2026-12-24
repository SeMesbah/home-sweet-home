import { useState } from 'react';
import { inApp, tellApp } from '../../app/host';
import type { Nook } from '../../app/nook';
import {
  backupIsDue,
  checkInsCsv,
  deleteEverything,
  exportBackup,
  importBackup,
  ImportError,
} from '../../data/backup';
import { patternsText } from '../strings.patterns';

const t = patternsText.data;

function download(name: string, type: string, content: string) {
  if (inApp()) return tellApp({ type: 'save', name, mime: type, content });
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers read the file only after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const today = () => new Date().toISOString().slice(0, 10);

export function YourData(props: {
  nook: Nook;
  lastExportAt: number | null;
  oldestRecordAt: number | null;
  now: number;
  onChange: () => Promise<void>;
}) {
  const { nook, lastExportAt } = props;
  const [message, setMessage] = useState('');
  const [confirming, setConfirming] = useState(false);
  const run = (work: () => Promise<string>) => {
    setMessage('');
    work()
      .then(setMessage)
      .catch((error: unknown) =>
        setMessage(error instanceof ImportError ? t.problems[error.problem] : t.failed),
      );
  };

  const exportJson = () =>
    run(async () => {
      const now = Date.now();
      const backup = await exportBackup(nook.db, now);
      // Settings are written from what the app uses now, even if none were ever saved. The copy
      // already knows that it is the latest backup.
      const current = { ...nook.getState().settings, lastExportAt: now };
      const settings = [{ ...current, id: 'app', createdAt: now, schemaVersion: 3 }];
      const file = JSON.stringify({ ...backup, settings });
      download(`home-sweet-home-backup-${today()}.json`, 'application/json', file);
      nook.change({ lastExportAt: now });
      return '';
    });
  const exportCsv = () =>
    run(async () => {
      const csv = checkInsCsv(await nook.db.checkInsSince(0));
      download(`home-sweet-home-check-ins-${today()}.csv`, 'text/csv', csv);
      return '';
    });
  const importJson = (file: File) =>
    run(async () => {
      const added = await importBackup(nook.db, file);
      await nook.dataReplaced();
      await props.onChange();
      return t.imported(added);
    });
  const remove = () =>
    run(async () => {
      await deleteEverything(nook.db, [localStorage, sessionStorage]);
      await nook.dataReplaced();
      await props.onChange();
      setConfirming(false);
      return t.deleted;
    });

  return (
    <>
      <p className="note">{t.intro}</p>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <section className="patterns-card">
        <h3>{t.exportTitle}</h3>
        {backupIsDue(lastExportAt, props.oldestRecordAt, props.now) && (
          <p className="patterns-due">{lastExportAt === null ? t.dueFirst : t.due}</p>
        )}
        <p>{lastExportAt === null ? t.never : t.last(lastExportAt)}</p>
        <div className="patterns-actions">
          <button onClick={exportJson}>{t.exportJson}</button>
          <button onClick={exportCsv}>{t.exportCsv}</button>
        </div>
        <p className="note">{t.plain}</p>
      </section>
      <section className="patterns-card">
        <h3>{t.importTitle}</h3>
        <label className="patterns-file">
          <span>{t.importJson}</span>
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              // Emptied, so that picking the same file again is noticed.
              e.target.value = '';
              if (file) importJson(file);
            }}
          />
        </label>
        <p className="note">{t.importNote}</p>
      </section>
      <section className="patterns-card">
        <h3>{t.deleteTitle}</h3>
        {confirming ? (
          <>
            <p>{t.deleteWarning}</p>
            <div className="patterns-actions">
              <button onClick={exportJson}>{t.exportJson}</button>
              <button onClick={() => setConfirming(false)}>{t.deleteNo}</button>
              <button className="patterns-danger" onClick={remove}>
                {t.deleteYes}
              </button>
            </div>
          </>
        ) : (
          <button onClick={() => setConfirming(true)}>{t.delete}</button>
        )}
      </section>
    </>
  );
}
