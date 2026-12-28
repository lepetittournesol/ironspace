/* Point d'entrée de l'application IronPace (PWA modulaire). */

import { db } from './db.js';
import { DEFAULT_SETTINGS } from './seed.js';
import { restTimer } from './timer.js';
import { exportJsonBackup } from './export.js';
import { daysSince } from './calc.js';
import { icon } from './ui/icons.js';
import { showToast } from './ui/toast.js';
import { mountTimerBar } from './ui/timerBar.js';
import { renderWorkoutView, applyWorkoutPreset } from './ui/workoutView.js';
import { renderWeekView } from './ui/weekView.js';
import { renderPrView } from './ui/prView.js';
import { renderStatsView } from './ui/statsView.js';
import { renderSettingsView } from './ui/settingsView.js';

const TAB_META = {
  workout: { title: 'Séance', subtitle: 'Saisie rapide Muscu & Cardio' },
  week: { title: 'Ma semaine', subtitle: 'Planning Matin/Aprem & fatigue (7j)' },
  pr: { title: 'Mur de PR', subtitle: 'Records automatiques & manuels' },
  stats: { title: 'Évolution', subtitle: 'Graphiques & filtres' },
  settings: { title: 'Réglages', subtitle: 'Poids, catalogue & sauvegarde' }
};

const state = {
  tab: 'workout',
  exercises: [],
  sets: [],
  runs: [],
  manualPRs: [],
  weekPlans: [],
  settings: { ...DEFAULT_SETTINGS }
};

const mainEl = document.getElementById('appMain');
const headerTitleEl = document.getElementById('headerTitle');
const headerSubtitleEl = document.getElementById('headerSubtitle');
const offlineBadgeEl = document.getElementById('offlineBadge');
const quickBackupBtn = document.getElementById('quickBackupBtn');

async function reloadAll() {
  const [exercises, sets, runs, manualPRs, weekPlans, settings] = await Promise.all([
    db.getAll('exercises'),
    db.getAll('sets'),
    db.getAll('runs'),
    db.getAll('manualPRs'),
    db.getAll('weekPlans'),
    db.getSettings()
  ]);
  state.exercises = exercises;
  state.sets = sets;
  state.runs = runs;
  state.manualPRs = manualPRs;
  state.weekPlans = weekPlans;
  state.settings = settings;

  restTimer.configure({
    soundEnabled: settings.soundEnabled,
    vibrationEnabled: settings.vibrationEnabled
  });
}

function buildBackupBannerHtml() {
  const totalEntries = state.sets.length + state.runs.length;
  if (totalEntries < 5) return '';

  const days = daysSince(state.settings.lastBackupAt);
  const reminderDays = state.settings.backupReminderDays || 14;
  if (days !== null && days < reminderDays) return '';

  const text = days === null
    ? 'Pense à faire ta première sauvegarde JSON (Fichiers / iCloud).'
    : `Dernière sauvegarde JSON il y a ${days} jours.`;

  return `
    <div class="alert-banner">
      <span>${text}</span>
      <button type="button" class="btn btn-sm btn-secondary" data-action="banner-backup">Exporter</button>
    </div>
  `;
}

const actions = {
  reloadAll,

  async saveSettings(partial) {
    state.settings = await db.saveSettings(partial);
    restTimer.configure({
      soundEnabled: state.settings.soundEnabled,
      vibrationEnabled: state.settings.vibrationEnabled
    });
  },

  async addSet(setObj) {
    await db.put('sets', setObj);
    state.sets.push(setObj);
  },

  async updateSet(setObj) {
    await db.put('sets', setObj);
    const idx = state.sets.findIndex((s) => s.id === setObj.id);
    if (idx >= 0) state.sets[idx] = setObj;
  },

  async deleteSet(id) {
    await db.delete('sets', id);
    state.sets = state.sets.filter((s) => s.id !== id);
  },

  async addRun(runObj) {
    await db.put('runs', runObj);
    state.runs.push(runObj);
  },

  async deleteRun(id) {
    await db.delete('runs', id);
    state.runs = state.runs.filter((r) => r.id !== id);
  },

  async saveManualPR(pr) {
    await db.put('manualPRs', pr);
    const idx = state.manualPRs.findIndex((p) => p.id === pr.id);
    if (idx >= 0) state.manualPRs[idx] = pr;
    else state.manualPRs.push(pr);
  },

  async deleteManualPR(id) {
    await db.delete('manualPRs', id);
    state.manualPRs = state.manualPRs.filter((p) => p.id !== id);
  },

  async saveExercise(ex) {
    await db.put('exercises', ex);
    const idx = state.exercises.findIndex((e) => e.id === ex.id);
    if (idx >= 0) state.exercises[idx] = ex;
    else state.exercises.push(ex);
  },

  async deleteExercise(id) {
    await db.delete('exercises', id);
    state.exercises = state.exercises.filter((e) => e.id !== id);
  },

  async saveWeekPlan(plan) {
    await db.put('weekPlans', plan);
    const idx = state.weekPlans.findIndex((p) => p.id === plan.id);
    if (idx >= 0) state.weekPlans[idx] = plan;
    else state.weekPlans.push(plan);
  },

  async deleteWeekPlan(id) {
    await db.delete('weekPlans', id);
    state.weekPlans = state.weekPlans.filter((p) => p.id !== id);
  },

  openWorkoutWithPreset(preset) {
    applyWorkoutPreset(preset, state);
    state.tab = 'workout';
    renderActiveTab();
    window.scrollTo({ top: 0, behavior: 'instant' });
  },

  async wipeHistory() {
    await Promise.all([
      db.clear('workouts'),
      db.clear('sets'),
      db.clear('runs'),
      db.clear('manualPRs')
    ]);
    state.sets = [];
    state.runs = [];
    state.manualPRs = [];
  },

  async triggerBackup() {
    try {
      await exportJsonBackup(db);
      state.settings = await db.getSettings();
      showToast('Sauvegarde JSON enregistrée !', 'success');
      renderActiveTab();
    } catch (err) {
      showToast('Échec de l’export JSON.', 'error');
      console.error(err);
    }
  }
};

function renderActiveTab() {
  const meta = TAB_META[state.tab] || TAB_META.workout;
  if (headerTitleEl) headerTitleEl.textContent = meta.title;
  if (headerSubtitleEl) headerSubtitleEl.textContent = meta.subtitle;

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === state.tab);
  });

  const ctx = {
    state,
    db,
    actions,
    backupBannerHtml: buildBackupBannerHtml()
  };

  if (state.tab === 'workout') renderWorkoutView(mainEl, ctx);
  else if (state.tab === 'week') renderWeekView(mainEl, ctx);
  else if (state.tab === 'pr') renderPrView(mainEl, ctx);
  else if (state.tab === 'stats') renderStatsView(mainEl, ctx);
  else if (state.tab === 'settings') renderSettingsView(mainEl, ctx);
}

function updateOfflineBadge() {
  if (!offlineBadgeEl) return;
  offlineBadgeEl.hidden = navigator.onLine;
}

function setupShellIcons() {
  document.querySelectorAll('.nav-icon[data-icon]').forEach((el) => {
    el.innerHTML = icon(el.dataset.icon);
  });
  if (quickBackupBtn) {
    quickBackupBtn.innerHTML = icon('download');
    quickBackupBtn.addEventListener('click', () => actions.triggerBackup());
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    let refreshed = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshed) return;
      refreshed = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
      })
      .catch((err) => {
        console.warn('Service Worker non enregistré:', err);
      });
  });
}

async function bootstrap() {
  setupShellIcons();
  updateOfflineBadge();
  mountTimerBar();

  // Resynchronisation du minuteur après veille iOS / changement d'onglet
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') restTimer.sync();
  });
  window.addEventListener('pageshow', () => restTimer.sync());
  window.addEventListener('focus', () => restTimer.sync());
  window.addEventListener('online', updateOfflineBadge);
  window.addEventListener('offline', updateOfflineBadge);

  // Navigation basse
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      restTimer.unlockAudio();
      state.tab = btn.dataset.tab;
      renderActiveTab();
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  });

  try {
    await db.init();
    await reloadAll();
    renderActiveTab();
    registerServiceWorker();
  } catch (err) {
    console.error('Erreur initialisation IronPace:', err);
    mainEl.innerHTML = `
      <div class="card">
        <h2 class="card-title" style="color:var(--danger);">Impossible d'ouvrir le stockage local</h2>
        <p class="small muted mt-1">
          Vérifie que tu n'es pas en navigation privée stricte (Safari bloque parfois IndexedDB dans ce mode).
        </p>
        <p class="small dim mt-1">${String(err.message || err)}</p>
      </div>
    `;
  }
}

bootstrap();
