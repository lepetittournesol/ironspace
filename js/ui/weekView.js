/* Vue Ma semaine : muscles inexploités & fatigue/stimulation musculaire sur les 7 derniers jours. */

import { getWeeklyMuscleCoverage, formatFullDate, round1 } from '../calc.js';
import { MUSCLE_GROUPS, LEGACY_MUSCLE_MAP } from '../seed.js';
import { icon, escapeHtml } from './icons.js';

const weekUiState = {
  showHidden: false
};

const STATUS_META = {
  unused: { label: 'Inexploité', tagClass: 'is-danger', barClass: 'is-unused' },
  light: { label: 'Léger', tagClass: 'is-warning', barClass: 'is-light' },
  optimal: { label: 'Bien stimulé', tagClass: 'is-success', barClass: 'is-optimal' },
  high: { label: 'Fatigue élevée', tagClass: 'is-accent', barClass: 'is-high' }
};

export function renderWeekView(container, ctx) {
  const { state, actions } = ctx;
  const hiddenSet = new Set(state.settings.hiddenMuscles || []);

  const allMuscles = getWeeklyMuscleCoverage(
    state.sets,
    state.exercises,
    MUSCLE_GROUPS,
    7,
    LEGACY_MUSCLE_MAP
  );

  const visibleMuscles = weekUiState.showHidden
    ? allMuscles
    : allMuscles.filter((m) => !hiddenSet.has(m.id));

  const unusedMuscles = visibleMuscles.filter((m) => m.status === 'unused');
  const workedCount = visibleMuscles.length - unusedMuscles.length;

  // Cardio stats sur 7 jours
  const cutoff = Date.now() - 7 * 86400000;
  const weekCardio = state.runs.filter((r) => {
    const t = new Date(r.completedAt || r.date).getTime();
    return !Number.isNaN(t) && t >= cutoff;
  });
  const weekCardioMin = Math.round(weekCardio.reduce((acc, r) => acc + (Number(r.durationSec) || 0), 0) / 60);
  const weekCardioKm = round1(weekCardio.reduce((acc, r) => acc + (Number(r.distanceKm) || 0), 0));
  const weekCardioKcal = Math.round(weekCardio.reduce((acc, r) => acc + (Number(r.caloriesEst) || 0), 0));

  // Tri : d'abord les plus sollicités, ou garder l'ordre anatomique ?
  // Tri par score décroissant puis ordre d'origine pour voir la fatigue en haut.
  const sortedMuscles = [...visibleMuscles].sort((a, b) => b.effectiveSets - a.effectiveSets);

  container.innerHTML = `
    <div class="stack-md">
      <!-- KPIs 7 jours -->
      <div class="grid-3">
        <div class="kpi-tile">
          <span class="kpi-label">Muscles actifs</span>
          <span class="kpi-value is-success">${workedCount} / ${visibleMuscles.length}</span>
          <span class="kpi-meta">7 derniers jours</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-label">Inexploités</span>
          <span class="kpi-value" style="color:${unusedMuscles.length > 0 ? 'var(--warning)' : 'var(--success)'};">${unusedMuscles.length}</span>
          <span class="kpi-meta">${unusedMuscles.length === 0 ? 'Semaine complète' : 'à cibler'}</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-label">Cardio (7j)</span>
          <span class="kpi-value is-accent">${weekCardioMin} min</span>
          <span class="kpi-meta">${weekCardioKm > 0 ? `${weekCardioKm} km` : `${weekCardio.length} séance(s)`}${weekCardioKcal > 0 ? ` · ${weekCardioKcal} kcal` : ''}</span>
        </div>
      </div>

      <!-- Muscles inexploités -->
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${icon('calendar')} Muscles inexploités (7 jours)</h2>
            <p class="card-subtitle">Aucun travail principal ni secondaire enregistré cette semaine</p>
          </div>
        </div>
        ${unusedMuscles.length === 0 ? `
          <div class="alert-banner is-ok">
            <span>Bravo ! Tous tes groupes musculaires suivis ont été stimulés cette semaine.</span>
          </div>
        ` : `
          <div class="chip-group">
            ${unusedMuscles.map((m) => `<span class="tag is-danger">${escapeHtml(m.label)}</span>`).join('')}
          </div>
        `}
      </div>

      <!-- Fatigue & stimulation par muscle -->
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Fatigue &amp; volume par muscle</h2>
            <p class="card-subtitle">Principal = 1 · Secondaire = 0.5 · RIR 0–2 (×1), RIR 3 (×0.8), RIR 4+ (×0.5)</p>
          </div>
        </div>

        <div class="stack-sm">
          ${sortedMuscles.map((m) => {
            const meta = STATUS_META[m.status] || STATUS_META.unused;
            const pct = Math.min(100, Math.round((m.effectiveSets / 15) * 100));
            return `
              <div class="muscle-row">
                <div class="row-between">
                  <span class="muscle-name">${escapeHtml(m.label)}</span>
                  <div class="row">
                    <span class="small muted"><strong>${m.effectiveSets}</strong> sér. eff.</span>
                    <span class="tag ${meta.tagClass}">${meta.label}</span>
                  </div>
                </div>
                <div class="muscle-bar-track">
                  <div class="muscle-bar-fill ${meta.barClass}" style="width:${pct}%;"></div>
                </div>
                <div class="small dim row-between">
                  <span>${m.primarySets} princ. · ${m.secondarySets} sec. · ${m.totalReps} reps</span>
                  <span>${m.lastDate ? `Dernier : ${formatFullDate(m.lastDate)}` : '—'}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Personnaliser les 16 muscles suivis -->
      <div class="card">
        <details class="details-toggle">
          <summary>
            <span>Personnaliser les muscles suivis (${visibleMuscles.length}/${MUSCLE_GROUPS.length})</span>
            <span class="small muted">Choisir</span>
          </summary>
          <div class="stack-sm">
            <p class="small muted" style="margin:0;">Décoche les muscles que tu ne souhaites pas suivre sur cette page (ex: cou, fléchisseurs…).</p>
            <div class="chip-group">
              ${MUSCLE_GROUPS.map((m) => {
                const active = !hiddenSet.has(m.id);
                return `
                  <button type="button" class="chip is-feeling ${active ? 'is-selected' : ''}" data-toggle-muscle="${escapeHtml(m.id)}">
                    ${escapeHtml(m.label)}
                  </button>
                `;
              }).join('')}
            </div>
            ${hiddenSet.size > 0 ? `
              <div class="switch-row" style="padding-bottom:0;">
                <span class="small muted">Afficher temporairement les muscles masqués</span>
                <label class="switch">
                  <input type="checkbox" id="showHiddenMusclesOpt" ${weekUiState.showHidden ? 'checked' : ''}>
                  <span class="switch-slider"></span>
                </label>
              </div>
            ` : ''}
          </div>
        </details>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-toggle-muscle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.toggleMuscle;
      const next = new Set(state.settings.hiddenMuscles || []);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      await actions.saveSettings({ hiddenMuscles: Array.from(next) });
      renderWeekView(container, ctx);
    });
  });

  container.querySelector('#showHiddenMusclesOpt')?.addEventListener('change', (e) => {
    weekUiState.showHidden = e.target.checked;
    renderWeekView(container, ctx);
  });
}
