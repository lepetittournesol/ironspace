/* Vue Ma semaine (V1.3) :
 * 1) Planning (Semaine type répétable + semaines en avance, découpé en Matin / Après-midi, Muscu + Cardio, bouton 1-clic "Faire")
 * 2) Muscles (7j) : muscles inexploités & fatigue musculaire
 */

import {
  uid, todayISO, formatShortDate, formatFullDate, round1,
  getWeeklyMuscleCoverage, getMondayISO, addDaysISO, getWeekDays, createEmptyWeekDays
} from '../calc.js';
import { MUSCLE_GROUPS, LEGACY_MUSCLE_MAP } from '../seed.js';
import { icon, escapeHtml } from './icons.js';
import { openModal, confirmDialog, showToast } from './toast.js';

const weekUiState = {
  subTab: 'plan', // 'plan' | 'muscles'
  planMode: 'calendar', // 'calendar' | 'template'
  mondayISO: getMondayISO(todayISO()),
  showHidden: false
};

const STATUS_META = {
  unused: { label: 'Inexploité', tagClass: 'is-danger', barClass: 'is-unused' },
  light: { label: 'Léger', tagClass: 'is-warning', barClass: 'is-light' },
  optimal: { label: 'Bien stimulé', tagClass: 'is-success', barClass: 'is-optimal' },
  high: { label: 'Fatigue élevée', tagClass: 'is-accent', barClass: 'is-high' }
};

function cloneDays(days) {
  const base = createEmptyWeekDays();
  if (!days || typeof days !== 'object') return base;
  for (const key of Object.keys(base)) {
    const d = days[key];
    if (d) {
      base[key] = {
        morning: Array.isArray(d.morning) ? d.morning.map((x) => ({ ...x })) : [],
        afternoon: Array.isArray(d.afternoon) ? d.afternoon.map((x) => ({ ...x })) : []
      };
    }
  }
  return base;
}

function getTemplatePlan(state) {
  const existing = (state.weekPlans || []).find((p) => p.id === 'template');
  return existing
    ? { ...existing, days: cloneDays(existing.days) }
    : { id: 'template', name: 'Semaine type', days: createEmptyWeekDays() };
}

function formatTargetSummary(item) {
  const parts = [];
  if (item.targetSets && item.targetReps) parts.push(`${item.targetSets}×${item.targetReps}`);
  else if (item.targetSets) parts.push(`${item.targetSets} série(s)`);
  if (item.targetDurationMin) parts.push(`${item.targetDurationMin} min`);
  if (item.targetDistanceKm) parts.push(`${item.targetDistanceKm} km`);
  return parts.join(' · ');
}

function isItemDone(item, dateISO, state) {
  const manualMap = state.settings.completedPlanItems || {};
  const key = `${dateISO}:${item.id}`;
  if (Object.prototype.hasOwnProperty.call(manualMap, key)) {
    return Boolean(manualMap[key]);
  }
  // Auto-détection : exercice enregistré ce jour-là dans sets ou runs
  const doneInSets = state.sets.some((s) => s.date === dateISO && s.exerciseId === item.exerciseId);
  if (doneInSets) return true;
  const doneInRuns = state.runs.some((r) => r.date === dateISO && r.exerciseId === item.exerciseId);
  return doneInRuns;
}

function openPlanItemModal({ state, dayLabel, slotLabel, existing = null, onSave }) {
  const strengthExercises = state.exercises
    .filter((e) => e.category !== 'cardio')
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const cardioExercises = state.exercises
    .filter((e) => e.category === 'cardio')
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  const existingEx = existing ? state.exercises.find((e) => e.id === existing.exerciseId) : null;
  const initialCategory = existingEx?.category === 'cardio' ? 'cardio' : 'strength';

  openModal({
    title: existing ? `Modifier (${dayLabel} · ${slotLabel})` : `Ajouter (${dayLabel} · ${slotLabel})`,
    contentHtml: `
      <form class="stack-md" id="planItemForm">
        <div class="field">
          <span class="field-label">Type</span>
          <div class="segmented">
            <button type="button" class="seg-btn ${initialCategory === 'strength' ? 'is-active' : ''}" data-pcat="strength">
              ${icon('dumbbell')} Musculation
            </button>
            <button type="button" class="seg-btn ${initialCategory === 'cardio' ? 'is-active' : ''}" data-pcat="cardio">
              ${icon('run')} Cardio
            </button>
          </div>
        </div>

        <div class="field">
          <span class="field-label">Exercice</span>
          <select class="select" name="exerciseId" id="planExerciseSelect" required></select>
        </div>

        <div class="grid-2" id="planStrengthTargets">
          <div class="field">
            <span class="field-label">Séries prévues (opt.)</span>
            <input class="input" name="targetSets" type="number" min="1" placeholder="ex: 4" value="${escapeHtml(existing?.targetSets ?? '')}">
          </div>
          <div class="field">
            <span class="field-label">Reps prévues (opt.)</span>
            <input class="input" name="targetReps" type="text" placeholder="ex: 8 ou 8-12" value="${escapeHtml(existing?.targetReps ?? '')}">
          </div>
        </div>

        <div class="grid-2" id="planCardioTargets">
          <div class="field">
            <span class="field-label">Durée min (opt.)</span>
            <input class="input" name="targetDurationMin" type="number" min="1" placeholder="ex: 30" value="${escapeHtml(existing?.targetDurationMin ?? '')}">
          </div>
          <div class="field">
            <span class="field-label">Distance km (opt.)</span>
            <input class="input" name="targetDistanceKm" type="text" inputmode="decimal" placeholder="ex: 5" value="${escapeHtml(existing?.targetDistanceKm ?? '')}">
          </div>
        </div>

        <div class="field">
          <span class="field-label">Note / consigne (opt.)</span>
          <input class="input" name="note" type="text" placeholder="ex: tempo lent, 15 km/h…" value="${escapeHtml(existing?.note ?? '')}">
        </div>

        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-close>Annuler</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Enregistrer' : 'Ajouter'}</button>
        </div>
      </form>
    `,
    onBind(sheet, close) {
      let cat = initialCategory;
      const selectEl = sheet.querySelector('#planExerciseSelect');
      const strengthTargets = sheet.querySelector('#planStrengthTargets');
      const cardioTargets = sheet.querySelector('#planCardioTargets');

      const syncCategory = () => {
        const list = cat === 'cardio' ? cardioExercises : strengthExercises;
        selectEl.innerHTML = list.map((ex) => `
          <option value="${escapeHtml(ex.id)}" ${existing?.exerciseId === ex.id ? 'selected' : ''}>
            ${escapeHtml(ex.name)}
          </option>
        `).join('');
        strengthTargets.hidden = cat === 'cardio';
        cardioTargets.hidden = cat !== 'cardio';
        sheet.querySelectorAll('[data-pcat]').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.pcat === cat);
        });
      };

      syncCategory();

      sheet.querySelectorAll('[data-pcat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          cat = btn.dataset.pcat;
          syncCategory();
        });
      });

      sheet.querySelector('[data-close]').onclick = close;
      sheet.querySelector('#planItemForm').onsubmit = async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        const exerciseId = String(fd.get('exerciseId') || '');
        if (!exerciseId) return;

        const item = {
          id: existing?.id || uid('plan'),
          exerciseId,
          targetSets: cat === 'strength' && fd.get('targetSets') ? Number(fd.get('targetSets')) : null,
          targetReps: cat === 'strength' ? String(fd.get('targetReps') || '').trim() : '',
          targetDurationMin: cat === 'cardio' && fd.get('targetDurationMin') ? Number(fd.get('targetDurationMin')) : null,
          targetDistanceKm: cat === 'cardio' && fd.get('targetDistanceKm')
            ? Number(String(fd.get('targetDistanceKm')).replace(',', '.')) || null
            : null,
          note: String(fd.get('note') || '').trim()
        };

        await onSave(item);
        close();
      };
    }
  });
}

function renderPlanSubView(container, ctx) {
  const { state, actions } = ctx;
  const exMap = new Map(state.exercises.map((e) => [e.id, e]));
  const templatePlan = getTemplatePlan(state);
  const customWeekId = `week-${weekUiState.mondayISO}`;
  const customPlanRaw = (state.weekPlans || []).find((p) => p.id === customWeekId);

  const isTemplateMode = weekUiState.planMode === 'template';
  const isCustomWeek = !isTemplateMode && Boolean(customPlanRaw);
  const activePlan = isTemplateMode
    ? templatePlan
    : (customPlanRaw ? { ...customPlanRaw, days: cloneDays(customPlanRaw.days) } : templatePlan);

  const canEditDirectly = isTemplateMode || isCustomWeek;
  const weekDays = getWeekDays(weekUiState.mondayISO);
  const today = todayISO();
  const currentMonday = getMondayISO(today);

  // Comptage rapide des séances prévues dans la semaine active
  let totalPlannedItems = 0;
  let totalDoneItems = 0;
  for (const d of weekDays) {
    const dayObj = activePlan.days[d.key] || { morning: [], afternoon: [] };
    for (const slot of ['morning', 'afternoon']) {
      for (const item of (dayObj[slot] || [])) {
        totalPlannedItems += 1;
        if (!isTemplateMode && isItemDone(item, d.dateISO, state)) totalDoneItems += 1;
      }
    }
  }

  const renderSlot = (day, slotKey, slotLabel, items) => {
    return `
      <div class="plan-slot">
        <div class="plan-slot-header">
          <span class="plan-slot-title">${slotKey === 'morning' ? '☀️ Matin' : '🌙 Après-midi'}</span>
          <button type="button" class="btn btn-ghost btn-sm" data-add-slot="${day.key}:${slotKey}">
            ${icon('plus')} Ajouter
          </button>
        </div>
        ${items.length === 0 ? `
          <div class="small dim" style="padding:2px 0;">Repos / rien de prévu</div>
        ` : `
          <div class="stack-sm">
            ${items.map((item) => {
              const ex = exMap.get(item.exerciseId);
              const exName = ex?.name || 'Exercice';
              const isCardio = ex?.category === 'cardio';
              const target = formatTargetSummary(item);
              const done = !isTemplateMode && isItemDone(item, day.dateISO, state);
              return `
                <div class="plan-item ${done ? 'is-done' : ''}">
                  ${!isTemplateMode ? `
                    <button type="button" class="plan-check ${done ? 'is-checked' : ''}" data-toggle-done="${day.dateISO}:${escapeHtml(item.id)}" aria-label="Marquer comme fait">
                      ${done ? icon('check') : ''}
                    </button>
                  ` : ''}
                  <div class="grow">
                    <div class="plan-item-name">
                      <span class="tag ${isCardio ? 'is-success' : 'is-accent'}" style="margin-right:4px;">${isCardio ? 'Cardio' : 'Muscu'}</span>
                      ${escapeHtml(exName)}
                    </div>
                    ${(target || item.note) ? `
                      <div class="small muted">
                        ${target ? `<strong>${escapeHtml(target)}</strong>` : ''}
                        ${target && item.note ? ' · ' : ''}
                        ${item.note ? escapeHtml(item.note) : ''}
                      </div>
                    ` : ''}
                  </div>
                  <div class="row">
                    ${!isTemplateMode ? `
                      <button type="button" class="btn btn-primary btn-sm" data-do-item="${day.dateISO}:${escapeHtml(item.exerciseId)}">
                        Faire
                      </button>
                    ` : ''}
                    ${canEditDirectly ? `
                      <button type="button" class="icon-btn is-sm" data-edit-item="${day.key}:${slotKey}:${escapeHtml(item.id)}" title="Modifier">${icon('edit')}</button>
                      <button type="button" class="icon-btn is-sm" data-del-item="${day.key}:${slotKey}:${escapeHtml(item.id)}" title="Supprimer">${icon('trash')}</button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  };

  container.innerHTML = `
    <div class="stack-md">
      <!-- Switch Planning Calendrier / Semaine type -->
      <div class="card stack-sm">
        <div class="segmented">
          <button type="button" class="seg-btn ${!isTemplateMode ? 'is-active' : ''}" data-pmode="calendar">
            ${icon('calendar')} Planning semaine
          </button>
          <button type="button" class="seg-btn ${isTemplateMode ? 'is-active' : ''}" data-pmode="template">
            ${icon('edit')} Semaine type
          </button>
        </div>

        ${!isTemplateMode ? `
          <div class="row-between mt-1">
            <button type="button" class="icon-btn" id="prevWeekBtn" title="Semaine précédente">‹</button>
            <div style="text-align:center;">
              <div style="font-weight:700; font-size:0.95rem;">Semaine du ${formatShortDate(weekUiState.mondayISO)}</div>
              <div class="small muted">
                ${isCustomWeek ? 'Semaine personnalisée' : 'Semaine type répétée'}
                ${totalPlannedItems > 0 ? ` · ${totalDoneItems}/${totalPlannedItems} fait(s)` : ''}
              </div>
            </div>
            <button type="button" class="icon-btn" id="nextWeekBtn" title="Semaine suivante">›</button>
          </div>

          <div class="row-wrap" style="justify-content:center;">
            ${weekUiState.mondayISO !== currentMonday ? `
              <button type="button" class="btn btn-secondary btn-sm" id="thisWeekBtn">Revenir à cette semaine</button>
            ` : ''}
            ${!isCustomWeek ? `
              <button type="button" class="btn btn-secondary btn-sm" id="customizeWeekBtn">Personnaliser cette semaine</button>
            ` : `
              <button type="button" class="btn btn-danger btn-sm" id="resetWeekBtn">Réinitialiser (semaine type)</button>
            `}
          </div>
        ` : `
          <div class="alert-banner is-ok">
            <span>Ta <strong>Semaine type</strong> se répète automatiquement chaque semaine (tu peux aussi personnaliser une semaine précise à l'avance).</span>
          </div>
        `}
      </div>

      ${totalPlannedItems === 0 ? `
        <div class="card">
          <div class="empty-state">
            <strong>Aucun exercice planifié</strong>
            ${isTemplateMode
              ? 'Utilise « + Ajouter » sur Matin ou Après-midi pour bâtir ta semaine type.'
              : 'Configure ta « Semaine type » (onglet juste au-dessus) ou appuie sur « + Ajouter » sur un créneau.'}
          </div>
        </div>
      ` : ''}

      <!-- 7 jours Lundi -> Dimanche -->
      <div class="stack-sm">
        ${weekDays.map((day) => {
          const dayObj = activePlan.days[day.key] || { morning: [], afternoon: [] };
          const isToday = !isTemplateMode && day.dateISO === today;
          const dayCount = dayObj.morning.length + dayObj.afternoon.length;
          return `
            <div class="card day-card ${isToday ? 'is-today' : ''}">
              <div class="row-between" style="margin-bottom:8px;">
                <div class="row">
                  <h3 class="card-title" style="margin:0;">
                    ${escapeHtml(day.label)}
                    ${!isTemplateMode ? `<span class="muted" style="font-weight:500;">${formatShortDate(day.dateISO)}</span>` : ''}
                  </h3>
                  ${isToday ? `<span class="tag is-accent">Aujourd'hui</span>` : ''}
                </div>
                <span class="small dim">${dayCount} prévu(s)</span>
              </div>
              <div class="stack-sm">
                ${renderSlot(day, 'morning', 'Matin', dayObj.morning)}
                ${renderSlot(day, 'afternoon', 'Après-midi', dayObj.afternoon)}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  // Bindings planning
  container.querySelectorAll('[data-pmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      weekUiState.planMode = btn.dataset.pmode;
      renderPlanSubView(container, ctx);
    });
  });

  container.querySelector('#prevWeekBtn')?.addEventListener('click', () => {
    weekUiState.mondayISO = addDaysISO(weekUiState.mondayISO, -7);
    renderPlanSubView(container, ctx);
  });

  container.querySelector('#nextWeekBtn')?.addEventListener('click', () => {
    weekUiState.mondayISO = addDaysISO(weekUiState.mondayISO, 7);
    renderPlanSubView(container, ctx);
  });

  container.querySelector('#thisWeekBtn')?.addEventListener('click', () => {
    weekUiState.mondayISO = currentMonday;
    renderPlanSubView(container, ctx);
  });

  container.querySelector('#customizeWeekBtn')?.addEventListener('click', async () => {
    const custom = {
      id: customWeekId,
      name: `Semaine du ${formatShortDate(weekUiState.mondayISO)}`,
      days: cloneDays(templatePlan.days)
    };
    await actions.saveWeekPlan(custom);
    showToast('Semaine prête à être personnalisée !', 'success');
    renderPlanSubView(container, ctx);
  });

  container.querySelector('#resetWeekBtn')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Revenir à la semaine type ?',
      message: 'Les modifications propres à cette semaine seront supprimées et elle suivra à nouveau ta Semaine type.',
      confirmLabel: 'Réinitialiser',
      danger: true
    });
    if (!ok) return;
    await actions.deleteWeekPlan(customWeekId);
    showToast('Semaine réinitialisée sur la semaine type', 'info');
    renderPlanSubView(container, ctx);
  });

  // Helper pour sauvegarder une modification sur la semaine active
  const ensureEditablePlan = async () => {
    if (isTemplateMode) return templatePlan;
    if (customPlanRaw) return { ...customPlanRaw, days: cloneDays(customPlanRaw.days) };
    // Si l'utilisateur clique "+ Ajouter" sur une semaine qui utilisait la semaine type,
    // on lui propose de modifier la semaine type OU uniquement cette semaine.
    return null;
  };

  container.querySelectorAll('[data-add-slot]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const [dayKey, slotKey] = btn.dataset.addSlot.split(':');
      const dayMeta = weekDays.find((d) => d.key === dayKey);
      const slotLabel = slotKey === 'morning' ? 'Matin' : 'Après-midi';

      let targetPlan = await ensureEditablePlan();
      if (!targetPlan) {
        // Créer automatiquement une personnalisation pour cette semaine ou éditer la semaine type ?
        // On propose le choix rapide dans une modale ou on passe par confirmation simple :
        const choice = await new Promise((resolve) => {
          openModal({
            title: 'Où ajouter cet exercice ?',
            contentHtml: `
              <p class="muted" style="margin:0;">Cette semaine utilise actuellement ta <strong>Semaine type</strong>.</p>
              <div class="stack-sm mt-2">
                <button type="button" class="btn btn-primary" data-pick="template">Ajouter à ma Semaine type (répété)</button>
                <button type="button" class="btn btn-secondary" data-pick="week">Uniquement pour la semaine du ${formatShortDate(weekUiState.mondayISO)}</button>
                <button type="button" class="btn btn-ghost" data-pick="cancel">Annuler</button>
              </div>
            `,
            onBind(sheet, close) {
              sheet.querySelector('[data-pick="template"]').onclick = () => { close(); resolve('template'); };
              sheet.querySelector('[data-pick="week"]').onclick = () => { close(); resolve('week'); };
              sheet.querySelector('[data-pick="cancel"]').onclick = () => { close(); resolve(null); };
            }
          });
        });
        if (!choice) return;
        targetPlan = choice === 'template'
          ? templatePlan
          : { id: customWeekId, name: `Semaine du ${formatShortDate(weekUiState.mondayISO)}`, days: cloneDays(templatePlan.days) };
      }

      openPlanItemModal({
        state,
        dayLabel: dayMeta?.label || '',
        slotLabel,
        onSave: async (item) => {
          targetPlan.days[dayKey][slotKey].push(item);
          await actions.saveWeekPlan(targetPlan);
          showToast('Ajouté au planning !', 'success');
          renderPlanSubView(container, ctx);
        }
      });
    });
  });

  container.querySelectorAll('[data-edit-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [dayKey, slotKey, itemId] = btn.dataset.editItem.split(':');
      const dayMeta = weekDays.find((d) => d.key === dayKey);
      const slotLabel = slotKey === 'morning' ? 'Matin' : 'Après-midi';
      const list = activePlan.days[dayKey]?.[slotKey] || [];
      const idx = list.findIndex((i) => i.id === itemId);
      if (idx < 0) return;

      openPlanItemModal({
        state,
        dayLabel: dayMeta?.label || '',
        slotLabel,
        existing: list[idx],
        onSave: async (updated) => {
          activePlan.days[dayKey][slotKey][idx] = updated;
          await actions.saveWeekPlan(activePlan);
          showToast('Planning mis à jour', 'success');
          renderPlanSubView(container, ctx);
        }
      });
    });
  });

  container.querySelectorAll('[data-del-item]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const [dayKey, slotKey, itemId] = btn.dataset.delItem.split(':');
      const list = activePlan.days[dayKey]?.[slotKey] || [];
      activePlan.days[dayKey][slotKey] = list.filter((i) => i.id !== itemId);
      await actions.saveWeekPlan(activePlan);
      showToast('Retiré du planning', 'info');
      renderPlanSubView(container, ctx);
    });
  });

  container.querySelectorAll('[data-toggle-done]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const [dateISO, itemId] = btn.dataset.toggleDone.split(':');
      const key = `${dateISO}:${itemId}`;
      const listItem = (() => {
        for (const d of weekDays) {
          if (d.dateISO !== dateISO) continue;
          const dayObj = activePlan.days[d.key] || { morning: [], afternoon: [] };
          const found = [...dayObj.morning, ...dayObj.afternoon].find((x) => x.id === itemId);
          if (found) return found;
        }
        return null;
      })();
      const currentDone = listItem ? isItemDone(listItem, dateISO, state) : false;
      const nextMap = { ...(state.settings.completedPlanItems || {}), [key]: !currentDone };
      await actions.saveSettings({ completedPlanItems: nextMap });
      renderPlanSubView(container, ctx);
    });
  });

  container.querySelectorAll('[data-do-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [dateISO, exerciseId] = btn.dataset.doItem.split(':');
      const ex = exMap.get(exerciseId);
      actions.openWorkoutWithPreset({
        date: dateISO,
        exerciseId,
        category: ex?.category === 'cardio' ? 'cardio' : 'strength'
      });
    });
  });
}

function renderMusclesSubView(container, ctx) {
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

  const cutoff = Date.now() - 7 * 86400000;
  const weekCardio = state.runs.filter((r) => {
    const t = new Date(r.completedAt || r.date).getTime();
    return !Number.isNaN(t) && t >= cutoff;
  });
  const weekCardioMin = Math.round(weekCardio.reduce((acc, r) => acc + (Number(r.durationSec) || 0), 0) / 60);
  const weekCardioKm = round1(weekCardio.reduce((acc, r) => acc + (Number(r.distanceKm) || 0), 0));
  const weekCardioKcal = Math.round(weekCardio.reduce((acc, r) => acc + (Number(r.caloriesEst) || 0), 0));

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
      renderMusclesSubView(container, ctx);
    });
  });

  container.querySelector('#showHiddenMusclesOpt')?.addEventListener('change', (e) => {
    weekUiState.showHidden = e.target.checked;
    renderMusclesSubView(container, ctx);
  });
}

export function renderWeekView(container, ctx) {
  container.innerHTML = `
    <div class="stack-md">
      <div class="segmented" role="tablist">
        <button type="button" class="seg-btn ${weekUiState.subTab === 'plan' ? 'is-active' : ''}" data-wtab="plan">
          ${icon('calendar')} Planning
        </button>
        <button type="button" class="seg-btn ${weekUiState.subTab === 'muscles' ? 'is-active' : ''}" data-wtab="muscles">
          ${icon('dumbbell')} Muscles (7j)
        </button>
      </div>
      <div id="weekSubContent"></div>
    </div>
  `;

  container.querySelectorAll('[data-wtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      weekUiState.subTab = btn.dataset.wtab;
      renderWeekView(container, ctx);
    });
  });

  const subHost = container.querySelector('#weekSubContent');
  if (weekUiState.subTab === 'plan') {
    renderPlanSubView(subHost, ctx);
  } else {
    renderMusclesSubView(subHost, ctx);
  }
}
