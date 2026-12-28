/* Module d'export et d'import JSON (sauvegarde complète) + CSV (tableur Excel/Numbers). */

import { STORES } from './db.js';
import { estimate1RM, setVolume, formatDuration, formatPace, todayISO } from './calc.js';

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function csvCell(value) {
  const str = String(value ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

export async function exportJsonBackup(db) {
  const data = await db.exportSnapshot();
  const payload = {
    app: 'IronPace',
    version: 1,
    exportedAt: new Date().toISOString(),
    data
  };

  const filename = `ironpace-backup-${todayISO()}.json`;
  triggerDownload(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  await db.saveSettings({ lastBackupAt: payload.exportedAt });
  return payload;
}

export async function importJsonBackup(file, db, mode = 'replace') {
  const text = await file.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Fichier JSON invalide (impossible à lire).');
  }

  // Accepte { data: { ... } } ou directement { exercises: [...], sets: [...] }
  const data = parsed && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!data || typeof data !== 'object') {
    throw new Error('Format de sauvegarde non reconnu.');
  }

  const hasValidStore = STORES.some((s) => Array.isArray(data[s]));
  if (!hasValidStore) {
    throw new Error('Ce fichier ne contient aucune collection IronPace valide.');
  }

  if (mode === 'merge') {
    await db.mergeSnapshot(data);
  } else {
    await db.replaceSnapshot(data);
  }

  return {
    exercises: Array.isArray(data.exercises) ? data.exercises.length : 0,
    sets: Array.isArray(data.sets) ? data.sets.length : 0,
    runs: Array.isArray(data.runs) ? data.runs.length : 0,
    manualPRs: Array.isArray(data.manualPRs) ? data.manualPRs.length : 0,
    weekPlans: Array.isArray(data.weekPlans) ? data.weekPlans.length : 0
  };
}

export function exportSetsCsv(sets, exercises) {
  const exMap = new Map(exercises.map((e) => [e.id, e.name]));
  const header = ['Date', 'Exercice', 'Poids (kg)', 'Reps', '1RM Epley (kg)', 'Volume (kg)', 'RIR', 'Repos (s)', 'Feeling', 'Note'];
  const rows = [header.map(csvCell).join(',')];

  for (const s of [...sets].sort((a, b) => (b.date || '').localeCompare(a.date || ''))) {
    rows.push([
      s.date || '',
      exMap.get(s.exerciseId) || s.exerciseId,
      s.weightKg ?? '',
      s.reps ?? '',
      estimate1RM(s.weightKg, s.reps),
      setVolume(s.weightKg, s.reps),
      s.rir ?? '',
      s.restSecUsed ?? '',
      (s.feelingTags || []).join(' | '),
      s.note || ''
    ].map(csvCell).join(','));
  }

  // BOM UTF-8 pour ouverture propre dans Excel Windows
  triggerDownload(`ironpace-muscu-${todayISO()}.csv`, '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
}

export function exportRunsCsv(runs) {
  const header = ['Date', 'Activité', 'Distance (km)', 'Durée', 'Durée (s)', 'Allure', 'Vitesse moy (km/h)', 'Calories est.', 'RPE', 'Blocs', 'Feeling', 'Note'];
  const rows = [header.map(csvCell).join(',')];

  for (const r of [...runs].sort((a, b) => (b.date || '').localeCompare(a.date || ''))) {
    const blocksSummary = Array.isArray(r.blocks) && r.blocks.length > 0
      ? r.blocks.map((b) => `${b.durationMin}min@${b.speedKmh}km/h(${b.distanceKm}km)`).join(' + ')
      : '';
    rows.push([
      r.date || '',
      r.cardioType || 'run',
      r.distanceKm ?? '',
      formatDuration(r.durationSec),
      r.durationSec ?? '',
      formatPace(r.paceSecPerKm),
      r.avgSpeedKmh ?? '',
      r.caloriesEst ?? '',
      r.rpe ?? '',
      blocksSummary,
      (r.feelingTags || []).join(' | '),
      r.note || ''
    ].map(csvCell).join(','));
  }

  triggerDownload(`ironpace-cardio-${todayISO()}.csv`, '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
}
