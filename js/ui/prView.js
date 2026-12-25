/* Vue Mur de PR : PR automatiques (muscu + course) et zone dédiée aux records manuels historiques. */

import {
  uid, todayISO, formatFullDate, formatDuration, formatPace,
  computeStrengthPRs, computeRunPRs
} from '../calc.js';
import { icon, escapeHtml } from './icons.js';
import { openModal, confirmDialog, showToast } from './toast.js';

const MANUAL_METRICS = [
  { id: 'maxWeight', label: 'Charge max (kg)', unit: 'kg' },
  { id: 'est1RM', label: '1RM (kg)', unit: 'kg' },
  { id: 'bestPace', label: 'Meilleure allure (ex: 4:15)', unit: '/km' },
  { id: 'maxDistance', label: 'Plus longue distance (km)', unit: 'km' },
  { id: 'custom', label: 'Autre record (temps, reps…)', unit: '' }
];

function metricMeta(metricId) {
  return MANUAL_METRICS.find((m) => m.id === metricId) || MANUAL_METRICS[4];
}

export function renderPrView(container, ctx) {
  const { state, actions } = ctx;
  const strengthPRs = computeStrengthPRs(state.sets, state.exercises);
  const runPRs = computeRunPRs(state.runs);
  const exMap = new Map(state.exercises.map((e) => [e.id, e]));

  const manualSorted = [...state.manualPRs].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  container.innerHTML = `
    <div class="stack-md">
      <!-- Auto Cardio PRs -->
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${icon('run')} Records Cardio (auto)</h2>
            <p class="card-subtitle">${runPRs ? `${runPRs.totalRuns} séance(s) · ${runPRs.totalKm} km cumulés` : 'Calculés automatiquement depuis ton historique'}</p>
          </div>
        </div>
        ${runPRs ? `
          <div class="grid-3">
            <div class="kpi-tile">
              <span class="kpi-label">Distance max</span>
              <span class="kpi-value is-success">${runPRs.longestDistance ? `${runPRs.longestDistance.value} km` : '—'}</span>
              <span class="kpi-meta">${runPRs.longestDistance ? formatFullDate(runPRs.longestDistance.date) : ''}</span>
            </div>
            <div class="kpi-tile">
              <span class="kpi-label">Meilleure allure</span>
              <span class="kpi-value is-accent">${runPRs.fastestPace ? formatPace(runPRs.fastestPace.value).replace(' /km', '') : '—'}</span>
              <span class="kpi-meta">${runPRs.fastestPace ? `${runPRs.fastestPace.distanceKm} km` : ''}</span>
            </div>
            <div class="kpi-tile">
              <span class="kpi-label">Durée max</span>
              <span class="kpi-value">${runPRs.longestDuration ? formatDuration(runPRs.longestDuration.value) : '—'}</span>
              <span class="kpi-meta">${runPRs.longestDuration ? formatFullDate(runPRs.longestDuration.date) : ''}</span>
            </div>
          </div>
        ` : `
          <div class="empty-state">
            <strong>Aucune sortie enregistrée</strong>
            Tes records de distance, durée et allure apparaîtront ici.
          </div>
        `}
      </div>

      <!-- Auto Strength PRs -->
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${icon('trophy')} Mur de PR Muscu (auto)</h2>
            <p class="card-subtitle">Charge max, 1RM Epley estimé et volume sur une série</p>
          </div>
        </div>

        ${strengthPRs.length === 0 ? `
          <div class="empty-state">
            <strong>Aucun record calculé</strong>
            Enregistre des séries dans l'onglet Séance pour remplir ton mur de PR.
          </div>
        ` : `
          <div class="list">
            ${strengthPRs.map((pr) => `
              <div class="list-item">
                <div class="grow">
                  <div class="list-item-title">${escapeHtml(pr.exerciseName)}</div>
                  <div class="row-wrap mt-1">
                    ${pr.maxWeight ? `<span class="tag is-accent">Max : ${pr.maxWeight.value} kg × ${pr.maxWeight.reps}</span>` : ''}
                    ${pr.best1RM ? `<span class="tag is-success">1RM : ${pr.best1RM.value} kg</span>` : ''}
                    ${pr.maxSetVolume ? `<span class="tag">Vol : ${pr.maxSetVolume.value} kg</span>` : ''}
                  </div>
                  <div class="small dim mt-1">${pr.totalSets} série(s) · dernier record ${pr.maxWeight ? formatFullDate(pr.maxWeight.date) : ''}</div>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>

      <!-- Manual Historical PRs -->
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Records historiques (manuels)</h2>
            <p class="card-subtitle">Saisis tes anciens PR réalisés avant d'utiliser l'app</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="addManualPrBtn">
            ${icon('plus')} Ajouter
          </button>
        </div>

        ${manualSorted.length === 0 ? `
          <div class="empty-state">
            <strong>Aucun record manuel</strong>
            Ajoute par exemple ton meilleur Développé couché ou ton chrono 10 km.
          </div>
        ` : `
          <div class="list">
            ${manualSorted.map((item) => {
              const exName = exMap.get(item.exerciseId)?.name || item.customTitle || 'Record';
              const meta = metricMeta(item.metric);
              return `
                <div class="list-item">
                  <div class="grow">
                    <div class="list-item-title">${escapeHtml(exName)}</div>
                    <div class="list-item-meta">
                      <strong>${escapeHtml(item.value)}${meta.unit ? ` ${meta.unit}` : ''}</strong>
                      · ${escapeHtml(meta.label)}
                      ${item.date ? ` · ${formatFullDate(item.date)}` : ''}
                    </div>
                    ${item.note ? `<div class="list-item-note">“${escapeHtml(item.note)}”</div>` : ''}
                  </div>
                  <div class="row">
                    <button type="button" class="icon-btn is-sm" data-edit-pr="${escapeHtml(item.id)}" title="Modifier">${icon('edit')}</button>
                    <button type="button" class="icon-btn is-sm" data-delete-pr="${escapeHtml(item.id)}" title="Supprimer">${icon('trash')}</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    </div>
  `;

  const openPrModal = (existing = null) => {
    const sortedEx = [...state.exercises].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    openModal({
      title: existing ? 'Modifier le record manuel' : 'Ajouter un record historique',
      contentHtml: `
        <form class="stack-md" id="manualPrForm">
          <div class="field">
            <span class="field-label">Exercice / Discipline</span>
            <select class="select" name="exerciseId">
              <option value="">— Autre (titre libre ci-dessous) —</option>
              ${sortedEx.map((ex) => `
                <option value="${escapeHtml(ex.id)}" ${existing?.exerciseId === ex.id ? 'selected' : ''}>
                  ${escapeHtml(ex.name)}
                </option>
              `).join('')}
            </select>
          </div>
          <div class="field">
            <span class="field-label">Titre libre (si "Autre")</span>
            <input class="input" name="customTitle" type="text" placeholder="ex: 10 km route, Planche lestée…" value="${escapeHtml(existing?.customTitle || '')}">
          </div>
          <div class="grid-2">
            <div class="field">
              <span class="field-label">Type de record</span>
              <select class="select" name="metric">
                ${MANUAL_METRICS.map((m) => `
                  <option value="${m.id}" ${existing?.metric === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>
                `).join('')}
              </select>
            </div>
            <div class="field">
              <span class="field-label">Valeur</span>
              <input class="input" name="value" type="text" placeholder="ex: 100 ou 42:10" value="${escapeHtml(existing?.value ?? '')}" required>
            </div>
          </div>
          <div class="field">
            <span class="field-label">Date (approximative)</span>
            <input class="input" name="date" type="date" value="${escapeHtml(existing?.date || todayISO())}">
          </div>
          <div class="field">
            <span class="field-label">Note (optionnel)</span>
            <textarea class="textarea" name="note" placeholder="Contexte, poids de corps, compétition…">${escapeHtml(existing?.note || '')}</textarea>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" data-close>Annuler</button>
            <button type="submit" class="btn btn-primary">${existing ? 'Enregistrer' : 'Ajouter'}</button>
          </div>
        </form>
      `,
      onBind(sheet, close) {
        sheet.querySelector('[data-close]').onclick = close;
        sheet.querySelector('#manualPrForm').onsubmit = async (ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.target);
          const exerciseId = String(fd.get('exerciseId') || '');
          const customTitle = String(fd.get('customTitle') || '').trim();
          const value = String(fd.get('value') || '').trim();

          if (!exerciseId && !customTitle) {
            showToast('Choisis un exercice ou indique un titre libre.', 'warning');
            return;
          }

          const record = {
            id: existing?.id || uid('pr'),
            exerciseId: exerciseId || null,
            customTitle: exerciseId ? '' : customTitle,
            metric: String(fd.get('metric') || 'maxWeight'),
            value,
            date: String(fd.get('date') || ''),
            note: String(fd.get('note') || '').trim()
          };

          await actions.saveManualPR(record);
          close();
          showToast(existing ? 'Record mis à jour' : 'Record ajouté !', 'success');
          renderPrView(container, ctx);
        };
      }
    });
  };

  container.querySelector('#addManualPrBtn')?.addEventListener('click', () => openPrModal(null));
  container.querySelectorAll('[data-edit-pr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const existing = state.manualPRs.find((p) => p.id === btn.dataset.editPr);
      if (existing) openPrModal(existing);
    });
  });
  container.querySelectorAll('[data-delete-pr]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Supprimer ce record ?',
        message: 'Ce record manuel sera définitivement effacé.',
        confirmLabel: 'Supprimer',
        danger: true
      });
      if (!ok) return;
      await actions.deleteManualPR(btn.dataset.deletePr);
      showToast('Record supprimé', 'info');
      renderPrView(container, ctx);
    });
  });
}
