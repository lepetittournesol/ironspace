/* Vue Séance : saisie rapide Musculation & Cardio (simple ou par blocs/périodes + calories) + journal du jour. */

import {
  uid, todayISO, formatShortDate, estimate1RM, setVolume, round1,
  formatRestTime, formatDuration, parseDurationInput, calcPaceSecPerKm, formatPace,
  estimateCardioMet, estimateCalories, computeCardioBlocksTotals
} from '../calc.js';
import { RIR_OPTIONS, RPE_OPTIONS, CARDIO_TYPES } from '../seed.js';
import { restTimer } from '../timer.js';
import { icon, escapeHtml } from './icons.js';
import { showToast, confirmDialog, openModal } from './toast.js';

const formState = {
  mode: 'strength', // 'strength' | 'cardio'
  selectedDate: todayISO(),
  exerciseId: '',
  weightKg: '',
  reps: '8',
  rir: 2,
  feelingTags: [],
  note: '',
  // Cardio
  cardioExerciseId: '',
  cardioEntryMode: 'simple', // 'simple' | 'blocks'
  distanceKm: '',
  durationText: '',
  blocks: [
    { durationMin: '20', inputMode: 'speed', speedKmh: '12', distanceKm: '' }
  ],
  rpe: 7,
  cardioFeelingTags: [],
  cardioNote: ''
};

function getLastSetForExercise(sets, exerciseId) {
  const matches = sets
    .filter((s) => s.exerciseId === exerciseId)
    .sort((a, b) => (b.completedAt || b.date || '').localeCompare(a.completedAt || a.date || ''));
  return matches[0] || null;
}

/**
 * Pré-remplit l'onglet Séance depuis le planning "Ma semaine".
 */
export function applyWorkoutPreset({ date, exerciseId, category } = {}, state = null) {
  if (date) formState.selectedDate = date;
  if (category === 'cardio') {
    formState.mode = 'cardio';
    if (exerciseId) formState.cardioExerciseId = exerciseId;
  } else {
    formState.mode = 'strength';
    if (exerciseId) {
      formState.exerciseId = exerciseId;
      if (state?.sets) {
        const prev = getLastSetForExercise(state.sets, exerciseId);
        if (prev) {
          formState.weightKg = String(prev.weightKg);
          formState.reps = String(prev.reps);
          formState.rir = prev.rir ?? 2;
        }
      }
    }
  }
}

function getFeelingLabel(settings, tagId) {
  const found = (settings.feelingTags || []).find((t) => t.id === tagId);
  return found ? found.label : tagId;
}

function getCardioMeta(ex) {
  const typeId = ex?.cardioType || 'run';
  return CARDIO_TYPES.find((t) => t.id === typeId) || CARDIO_TYPES[0];
}

function ensureWorkoutDefaults(state) {
  const strengthExercises = state.exercises.filter((e) => e.category !== 'cardio');
  const cardioExercises = state.exercises.filter((e) => e.category === 'cardio');

  if (!formState.exerciseId || !strengthExercises.some((e) => e.id === formState.exerciseId)) {
    const preferred = state.settings.lastExerciseId;
    formState.exerciseId = strengthExercises.some((e) => e.id === preferred)
      ? preferred
      : (strengthExercises[0]?.id || '');

    const last = getLastSetForExercise(state.sets, formState.exerciseId);
    if (last) {
      formState.weightKg = String(last.weightKg);
      formState.reps = String(last.reps);
      formState.rir = last.rir ?? 2;
    } else if (!formState.weightKg) {
      formState.weightKg = '20';
    }
  }

  if (!formState.cardioExerciseId || !cardioExercises.some((e) => e.id === formState.cardioExerciseId)) {
    const preferredRun = state.settings.lastRunTypeId;
    formState.cardioExerciseId = cardioExercises.some((e) => e.id === preferredRun)
      ? preferredRun
      : (cardioExercises[0]?.id || '');
  }
}

function computeSimpleCardioPreview(cardioMeta, bodyWeightKg) {
  const durSec = parseDurationInput(formState.durationText);
  const distKm = cardioMeta.supportsSpeed
    ? Math.max(0, Number(String(formState.distanceKm).replace(',', '.')) || 0)
    : 0;
  const speedKmh = durSec > 0 && distKm > 0 ? round1(distKm / (durSec / 3600)) : 0;
  const pace = calcPaceSecPerKm(distKm, durSec);
  const met = estimateCardioMet(cardioMeta.id, speedKmh, formState.rpe);
  const calories = estimateCalories(met, bodyWeightKg, durSec);
  return { durSec, distKm, speedKmh, pace, calories };
}

export function renderWorkoutView(container, ctx) {
  const { state, actions } = ctx;
  ensureWorkoutDefaults(state);

  const strengthExercises = state.exercises
    .filter((e) => e.category !== 'cardio')
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const cardioExercises = state.exercises
    .filter((e) => e.category === 'cardio')
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  const currentEx = strengthExercises.find((e) => e.id === formState.exerciseId);
  const lastSet = currentEx ? getLastSetForExercise(state.sets, currentEx.id) : null;

  const currentCardioEx = cardioExercises.find((e) => e.id === formState.cardioExerciseId) || cardioExercises[0];
  const cardioMeta = getCardioMeta(currentCardioEx);
  const bodyWeightKg = state.settings.bodyWeightKg;

  const daySets = state.sets
    .filter((s) => s.date === formState.selectedDate)
    .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));

  const dayRuns = state.runs
    .filter((r) => r.date === formState.selectedDate)
    .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));

  const totalDayVolume = daySets.reduce((acc, s) => acc + setVolume(s.weightKg, s.reps), 0);
  const totalDayKm = dayRuns.reduce((acc, r) => acc + (Number(r.distanceKm) || 0), 0);
  const totalDayCardioMin = Math.round(dayRuns.reduce((acc, r) => acc + (Number(r.durationSec) || 0), 0) / 60);

  const exMap = new Map(state.exercises.map((e) => [e.id, e]));
  const preview1RM = estimate1RM(Number(String(formState.weightKg).replace(',', '.')), Number(formState.reps));
  const previewVol = setVolume(Number(String(formState.weightKg).replace(',', '.')), Number(formState.reps));

  const useBlocks = cardioMeta.supportsSpeed && formState.cardioEntryMode === 'blocks';
  const simplePrev = computeSimpleCardioPreview(cardioMeta, bodyWeightKg);
  const blocksPrev = useBlocks
    ? computeCardioBlocksTotals(formState.blocks, cardioMeta.id, formState.rpe, bodyWeightKg)
    : null;

  const isToday = formState.selectedDate === todayISO();

  container.innerHTML = `
    <div class="stack-md">
      ${ctx.backupBannerHtml || ''}

      <!-- Mode Switcher + Date -->
      <div class="card">
        <div class="segmented" role="tablist">
          <button type="button" class="seg-btn ${formState.mode === 'strength' ? 'is-active' : ''}" data-mode="strength">
            ${icon('dumbbell')} Musculation
          </button>
          <button type="button" class="seg-btn ${formState.mode === 'cardio' ? 'is-active' : ''}" data-mode="cardio">
            ${icon('run')} Cardio
          </button>
        </div>

        <div class="row-between mt-2">
          <label class="field-label" for="workoutDateInput" style="margin:0;">Date ${isToday ? '(Aujourd’hui)' : ''}</label>
          <input id="workoutDateInput" type="date" class="input" style="width:auto; padding:6px 10px; font-size:0.86rem;" value="${escapeHtml(formState.selectedDate)}">
        </div>
      </div>

      ${formState.mode === 'strength' ? `
        <!-- Quick Strength Logger -->
        <form class="card stack-md" id="strengthForm">
          <div class="field">
            <div class="field-label">
              <span>Exercice</span>
              ${currentEx ? `<span class="tag is-accent">${icon('timer')} Repos ${formatRestTime(currentEx.defaultRestSec)}</span>` : ''}
            </div>
            <select id="exerciseSelect" class="select">
              ${strengthExercises.map((ex) => `
                <option value="${escapeHtml(ex.id)}" ${ex.id === formState.exerciseId ? 'selected' : ''}>
                  ${escapeHtml(ex.name)}
                </option>
              `).join('')}
            </select>
            ${lastSet ? `
              <div class="small muted">
                Dernière fois (${formatShortDate(lastSet.date)}) :
                <strong>${lastSet.weightKg} kg × ${lastSet.reps}</strong>
                ${lastSet.rir !== undefined && lastSet.rir !== '' ? ` · RIR ${lastSet.rir >= 4 ? '4+' : lastSet.rir}` : ''}
                · 1RM ~${estimate1RM(lastSet.weightKg, lastSet.reps)} kg
              </div>
            ` : `<div class="small dim">Aucune série enregistrée pour cet exercice.</div>`}
          </div>

          <div class="grid-2">
            <div class="field">
              <span class="field-label">Poids (kg)</span>
              <div class="stepper">
                <button type="button" class="stepper-btn" data-step-target="weight" data-step="-2.5">−</button>
                <input id="weightInput" class="stepper-input" type="text" inputmode="decimal" value="${escapeHtml(formState.weightKg)}" placeholder="0" aria-label="Poids en kg">
                <button type="button" class="stepper-btn" data-step-target="weight" data-step="2.5">+</button>
              </div>
            </div>

            <div class="field">
              <span class="field-label">Reps</span>
              <div class="stepper">
                <button type="button" class="stepper-btn" data-step-target="reps" data-step="-1">−</button>
                <input id="repsInput" class="stepper-input" type="number" inputmode="numeric" min="1" value="${escapeHtml(formState.reps)}" placeholder="8" aria-label="Répétitions">
                <button type="button" class="stepper-btn" data-step-target="reps" data-step="1">+</button>
              </div>
            </div>
          </div>

          <div class="field">
            <span class="field-label">RIR (répétitions en réserve)</span>
            <div class="chip-row-equal" id="rirChips">
              ${RIR_OPTIONS.map((opt) => `
                <button type="button" class="chip is-square ${Number(formState.rir) === opt.value ? 'is-selected' : ''}" data-rir="${opt.value}">
                  ${opt.label}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="metric-banner" id="strengthPreview">
            <span>1RM estimé (Epley) : <strong id="prev1RM">${preview1RM || '—'} kg</strong></span>
            <span>Vol. série : <strong id="prevVol">${previewVol || '—'} kg</strong></span>
          </div>

          <details class="details-toggle" ${(formState.feelingTags.length > 0 || formState.note) ? 'open' : ''}>
            <summary>
              <span>Feeling &amp; commentaire (optionnel)</span>
              <span class="small muted">${formState.feelingTags.length > 0 ? `${formState.feelingTags.length} tag(s)` : 'Ouvrir'}</span>
            </summary>
            <div class="stack-sm">
              <div class="chip-group" id="feelingChips">
                ${(state.settings.feelingTags || []).map((tag) => {
                  const sel = formState.feelingTags.includes(tag.id);
                  const danger = tag.id === 'douleur';
                  return `
                    <button type="button" class="chip is-feeling ${danger ? 'is-danger' : ''} ${sel ? 'is-selected' : ''}" data-feeling="${escapeHtml(tag.id)}">
                      ${escapeHtml(tag.label)}
                    </button>
                  `;
                }).join('')}
              </div>
              <textarea id="noteInput" class="textarea" placeholder="Sensations, technique, douleur, matériel…">${escapeHtml(formState.note)}</textarea>
            </div>
          </details>

          <div class="row">
            <button type="submit" class="btn btn-primary is-lg grow">
              ${icon('check')} Valider la série${currentEx?.defaultRestSec > 0 && state.settings.autoStartTimer ? ` + repos ${formatRestTime(currentEx.defaultRestSec)}` : ''}
            </button>
            ${currentEx?.defaultRestSec > 0 ? `
              <button type="button" class="btn btn-secondary" id="manualTimerBtn" title="Lancer le minuteur sans ajouter de série" style="min-height:50px;">
                ${icon('timer')}
              </button>
            ` : ''}
          </div>
        </form>
      ` : `
        <!-- Cardio Logger (Simple ou Périodes / Blocs) -->
        <form class="card stack-md" id="cardioForm">
          <div class="field">
            <span class="field-label">Activité cardio</span>
            <select id="cardioTypeSelect" class="select">
              ${cardioExercises.map((ex) => `
                <option value="${escapeHtml(ex.id)}" ${ex.id === formState.cardioExerciseId ? 'selected' : ''}>
                  ${escapeHtml(ex.name)}
                </option>
              `).join('')}
            </select>
          </div>

          ${cardioMeta.supportsSpeed ? `
            <div class="segmented" aria-label="Mode de saisie cardio">
              <button type="button" class="seg-btn ${formState.cardioEntryMode === 'simple' ? 'is-active' : ''}" data-cardio-mode="simple">
                Saisie simple
              </button>
              <button type="button" class="seg-btn ${formState.cardioEntryMode === 'blocks' ? 'is-active' : ''}" data-cardio-mode="blocks">
                Périodes / Blocs
              </button>
            </div>
          ` : ''}

          ${!useBlocks ? `
            <div class="${cardioMeta.supportsSpeed ? 'grid-2' : ''}">
              ${cardioMeta.supportsSpeed ? `
                <div class="field">
                  <span class="field-label">Distance (km)</span>
                  <input id="distanceInput" class="input" type="text" inputmode="decimal" value="${escapeHtml(formState.distanceKm)}" placeholder="ex: 5.5">
                </div>
              ` : ''}
              <div class="field">
                <span class="field-label">Durée (mm:ss ou min)</span>
                <input id="durationInput" class="input" type="text" value="${escapeHtml(formState.durationText)}" placeholder="ex: 32:45 ou 45" required>
              </div>
            </div>

            <div class="metric-banner" id="cardioSimplePreview">
              ${cardioMeta.supportsSpeed ? `
                <span>Allure : <strong id="prevPace">${formatPace(simplePrev.pace)}</strong>${simplePrev.speedKmh > 0 ? ` (${simplePrev.speedKmh} km/h)` : ''}</span>
              ` : `
                <span>Durée : <strong id="prevDur">${simplePrev.durSec > 0 ? formatDuration(simplePrev.durSec) : '—'}</strong></span>
              `}
              <span id="prevCalWrap">${simplePrev.calories !== null ? `~<strong>${simplePrev.calories} kcal</strong>` : (bodyWeightKg ? '— kcal' : 'Poids non défini')}</span>
            </div>
          ` : `
            <!-- Périodes / Blocs -->
            <div class="stack-sm">
              <div class="row-between">
                <span class="field-label" style="margin:0;">Périodes (${formState.blocks.length})</span>
                <button type="button" class="btn btn-secondary btn-sm" id="addBlockBtn">${icon('plus')} Ajouter une période</button>
              </div>

              <div class="stack-sm" id="blocksList">
                ${formState.blocks.map((blk, idx) => {
                  const computed = blocksPrev.blocks[idx];
                  return `
                    <div class="block-row" data-block-idx="${idx}">
                      <div class="row-between">
                        <strong class="small">Période ${idx + 1}</strong>
                        <div class="row">
                          <button type="button" class="tag ${blk.inputMode === 'speed' ? 'is-accent' : ''}" data-block-toggle="${idx}">
                            ${blk.inputMode === 'speed' ? 'Vitesse (km/h)' : 'Distance (km)'}
                          </button>
                          ${formState.blocks.length > 1 ? `
                            <button type="button" class="icon-btn is-sm" data-block-remove="${idx}" title="Retirer">×</button>
                          ` : ''}
                        </div>
                      </div>
                      <div class="grid-2 mt-1">
                        <div class="field">
                          <span class="field-label">Durée (min)</span>
                          <input class="input" type="text" inputmode="decimal" data-block-dur="${idx}" value="${escapeHtml(blk.durationMin)}" placeholder="20">
                        </div>
                        <div class="field">
                          <span class="field-label">${blk.inputMode === 'speed' ? 'Vitesse (km/h)' : 'Distance (km)'}</span>
                          ${blk.inputMode === 'speed' ? `
                            <input class="input" type="text" inputmode="decimal" data-block-val="${idx}" value="${escapeHtml(blk.speedKmh)}" placeholder="15">
                          ` : `
                            <input class="input" type="text" inputmode="decimal" data-block-val="${idx}" value="${escapeHtml(blk.distanceKm)}" placeholder="5">
                          `}
                        </div>
                      </div>
                      <div class="small muted mt-1" data-block-summary="${idx}">
                        ${blk.inputMode === 'speed'
                          ? `Distance calculée : <strong>${computed.distanceKm} km</strong>`
                          : `Vitesse calculée : <strong>${computed.speedKmh} km/h</strong>`}
                        ${computed.calories !== null ? ` · ~${computed.calories} kcal` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>

              <div class="metric-banner" id="cardioBlocksPreview">
                <span>Total : <strong>${formatDuration(blocksPrev.totalDurationSec)}</strong> · <strong>${blocksPrev.totalDistanceKm} km</strong> (${blocksPrev.avgSpeedKmh || '—'} km/h)</span>
                <span>${blocksPrev.calories !== null ? `~<strong>${blocksPrev.calories} kcal</strong>` : (bodyWeightKg ? '— kcal' : 'Poids non défini')}</span>
              </div>
            </div>
          `}

          ${!bodyWeightKg ? `
            <div class="small dim">Astuce : renseigne ton poids (kg) dans <strong>Réglages</strong> pour estimer automatiquement les calories brûlées.</div>
          ` : ''}

          <div class="field">
            <span class="field-label">RPE (effort ressenti 4–10)</span>
            <div class="chip-row-rpe" id="rpeChips">
              ${RPE_OPTIONS.map((opt) => `
                <button type="button" class="chip is-square ${Number(formState.rpe) === opt.value ? 'is-selected' : ''}" data-rpe="${opt.value}">
                  ${opt.label}
                </button>
              `).join('')}
            </div>
          </div>

          <details class="details-toggle" ${(formState.cardioFeelingTags.length > 0 || formState.cardioNote) ? 'open' : ''}>
            <summary>
              <span>Feeling &amp; commentaire (optionnel)</span>
              <span class="small muted">${formState.cardioFeelingTags.length > 0 ? `${formState.cardioFeelingTags.length} tag(s)` : 'Ouvrir'}</span>
            </summary>
            <div class="stack-sm">
              <div class="chip-group" id="cardioFeelingChips">
                ${(state.settings.feelingTags || []).map((tag) => {
                  const sel = formState.cardioFeelingTags.includes(tag.id);
                  const danger = tag.id === 'douleur';
                  return `
                    <button type="button" class="chip is-feeling ${danger ? 'is-danger' : ''} ${sel ? 'is-selected' : ''}" data-cardio-feeling="${escapeHtml(tag.id)}">
                      ${escapeHtml(tag.label)}
                    </button>
                  `;
                }).join('')}
              </div>
              <textarea id="cardioNoteInput" class="textarea" placeholder="Terrain, météo, cardio, douleurs…">${escapeHtml(formState.cardioNote)}</textarea>
            </div>
          </details>

          <button type="submit" class="btn btn-primary is-lg">
            ${icon('check')} Enregistrer la séance cardio
          </button>
        </form>
      `}

      <!-- Day Summary -->
      <div class="grid-2">
        <div class="kpi-tile">
          <span class="kpi-label">Muscu (${formatShortDate(formState.selectedDate)})</span>
          <span class="kpi-value is-accent">${daySets.length} série${daySets.length > 1 ? 's' : ''}</span>
          <span class="kpi-meta">${Math.round(totalDayVolume)} kg soulevés</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-label">Cardio (${formatShortDate(formState.selectedDate)})</span>
          <span class="kpi-value is-success">${totalDayCardioMin} min</span>
          <span class="kpi-meta">${totalDayKm > 0 ? `${totalDayKm.toFixed(1)} km · ` : ''}${dayRuns.length} séance(s)</span>
        </div>
      </div>

      <!-- Day Entries List -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Journal du ${formatShortDate(formState.selectedDate)}</h2>
        </div>

        ${daySets.length === 0 && dayRuns.length === 0 ? `
          <div class="empty-state">
            <strong>Rien d'enregistré ce jour</strong>
            Valide ta première série ou séance cardio juste au-dessus.
          </div>
        ` : `
          <div class="list">
            ${dayRuns.map((run) => {
              const exName = exMap.get(run.exerciseId)?.name || 'Cardio';
              return `
                <div class="list-item">
                  <div class="grow">
                    <div class="list-item-title">${icon('run')} ${escapeHtml(exName)}</div>
                    <div class="list-item-meta">
                      ${run.distanceKm > 0 ? `<strong>${run.distanceKm} km</strong> · ` : ''}
                      ${formatDuration(run.durationSec)}
                      ${run.paceSecPerKm > 0 ? ` · <strong>${formatPace(run.paceSecPerKm)}</strong>` : ''}
                      ${run.caloriesEst ? ` · ~${run.caloriesEst} kcal` : ''}
                      ${run.rpe ? ` · RPE ${run.rpe}` : ''}
                    </div>
                    ${Array.isArray(run.blocks) && run.blocks.length > 1 ? `
                      <div class="row-wrap mt-1">
                        ${run.blocks.map((b, i) => `<span class="tag">P${i + 1}: ${b.durationMin}m @ ${b.speedKmh} km/h</span>`).join('')}
                      </div>
                    ` : ''}
                    ${run.feelingTags?.length ? `
                      <div class="row-wrap mt-1">
                        ${run.feelingTags.map((t) => `<span class="tag ${t === 'douleur' ? 'is-danger' : 'is-success'}">${escapeHtml(getFeelingLabel(state.settings, t))}</span>`).join('')}
                      </div>
                    ` : ''}
                    ${run.note ? `<div class="list-item-note">“${escapeHtml(run.note)}”</div>` : ''}
                  </div>
                  <div class="row">
                    <button type="button" class="icon-btn is-sm" data-delete-run="${escapeHtml(run.id)}" title="Supprimer">${icon('trash')}</button>
                  </div>
                </div>
              `;
            }).join('')}

            ${daySets.map((s) => {
              const exName = exMap.get(s.exerciseId)?.name || 'Exercice';
              const e1rm = estimate1RM(s.weightKg, s.reps);
              return `
                <div class="list-item">
                  <div class="grow">
                    <div class="list-item-title">${escapeHtml(exName)}</div>
                    <div class="list-item-meta">
                      <strong>${s.weightKg} kg × ${s.reps}</strong>
                      · RIR ${s.rir >= 4 ? '4+' : s.rir}
                      · 1RM ~${e1rm} kg
                    </div>
                    ${s.feelingTags?.length ? `
                      <div class="row-wrap mt-1">
                        ${s.feelingTags.map((t) => `<span class="tag ${t === 'douleur' ? 'is-danger' : 'is-success'}">${escapeHtml(getFeelingLabel(state.settings, t))}</span>`).join('')}
                      </div>
                    ` : ''}
                    ${s.note ? `<div class="list-item-note">“${escapeHtml(s.note)}”</div>` : ''}
                  </div>
                  <div class="row">
                    <button type="button" class="icon-btn is-sm" data-edit-set="${escapeHtml(s.id)}" title="Modifier">${icon('edit')}</button>
                    <button type="button" class="icon-btn is-sm" data-delete-set="${escapeHtml(s.id)}" title="Supprimer">${icon('trash')}</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    </div>
  `;

  // Bind mode switch
  container.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      formState.mode = btn.dataset.mode;
      renderWorkoutView(container, ctx);
    });
  });

  container.querySelector('#workoutDateInput')?.addEventListener('change', (e) => {
    formState.selectedDate = e.target.value || todayISO();
    renderWorkoutView(container, ctx);
  });

  container.querySelector('[data-action="banner-backup"]')?.addEventListener('click', () => {
    actions.triggerBackup();
  });

  if (formState.mode === 'strength') {
    const updatePreview = () => {
      const w = Number(String(formState.weightKg).replace(',', '.'));
      const r = Number(formState.reps);
      const p1 = container.querySelector('#prev1RM');
      const pv = container.querySelector('#prevVol');
      if (p1) p1.textContent = `${estimate1RM(w, r) || '—'} kg`;
      if (pv) pv.textContent = `${setVolume(w, r) || '—'} kg`;
    };

    container.querySelector('#exerciseSelect')?.addEventListener('change', async (e) => {
      formState.exerciseId = e.target.value;
      const prev = getLastSetForExercise(state.sets, formState.exerciseId);
      if (prev) {
        formState.weightKg = String(prev.weightKg);
        formState.reps = String(prev.reps);
        formState.rir = prev.rir ?? 2;
      }
      await actions.saveSettings({ lastExerciseId: formState.exerciseId });
      renderWorkoutView(container, ctx);
    });

    const weightInput = container.querySelector('#weightInput');
    const repsInput = container.querySelector('#repsInput');

    weightInput?.addEventListener('input', (e) => {
      formState.weightKg = e.target.value;
      updatePreview();
    });
    repsInput?.addEventListener('input', (e) => {
      formState.reps = e.target.value;
      updatePreview();
    });

    container.querySelectorAll('[data-step-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.stepTarget;
        const delta = Number(btn.dataset.step);
        if (target === 'weight') {
          const cur = Number(String(formState.weightKg).replace(',', '.')) || 0;
          const next = Math.max(0, Math.round((cur + delta) * 4) / 4);
          formState.weightKg = String(next);
          if (weightInput) weightInput.value = formState.weightKg;
        } else {
          const cur = Number(formState.reps) || 0;
          const next = Math.max(1, cur + delta);
          formState.reps = String(next);
          if (repsInput) repsInput.value = formState.reps;
        }
        updatePreview();
      });
    });

    container.querySelectorAll('[data-rir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        formState.rir = Number(btn.dataset.rir);
        container.querySelectorAll('[data-rir]').forEach((b) => b.classList.remove('is-selected'));
        btn.classList.add('is-selected');
      });
    });

    container.querySelectorAll('[data-feeling]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tag = btn.dataset.feeling;
        const idx = formState.feelingTags.indexOf(tag);
        if (idx >= 0) {
          formState.feelingTags.splice(idx, 1);
          btn.classList.remove('is-selected');
        } else {
          formState.feelingTags.push(tag);
          btn.classList.add('is-selected');
        }
      });
    });

    container.querySelector('#noteInput')?.addEventListener('input', (e) => {
      formState.note = e.target.value;
    });

    container.querySelector('#manualTimerBtn')?.addEventListener('click', () => {
      if (currentEx?.defaultRestSec > 0) {
        restTimer.start(currentEx.defaultRestSec, currentEx.name);
        showToast(`Minuteur lancé : ${formatRestTime(currentEx.defaultRestSec)}`, 'info');
      }
    });

    container.querySelector('#strengthForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      restTimer.unlockAudio();

      const weight = Number(String(formState.weightKg).replace(',', '.'));
      const reps = Math.round(Number(formState.reps));

      if (!formState.exerciseId) {
        showToast('Choisis un exercice.', 'warning');
        return;
      }
      if (Number.isNaN(weight) || weight < 0 || Number.isNaN(reps) || reps <= 0) {
        showToast('Entre un poids valide et au moins 1 rep.', 'warning');
        return;
      }

      const entry = {
        id: uid('set'),
        workoutId: `wk-${formState.selectedDate}`,
        date: formState.selectedDate,
        exerciseId: formState.exerciseId,
        weightKg: Math.round(weight * 100) / 100,
        reps,
        rir: formState.rir,
        restSecUsed: currentEx?.defaultRestSec || 0,
        feelingTags: [...formState.feelingTags],
        note: formState.note.trim(),
        completedAt: new Date().toISOString()
      };

      await actions.addSet(entry);
      formState.note = '';

      if (state.settings.autoStartTimer && currentEx?.defaultRestSec > 0) {
        restTimer.start(currentEx.defaultRestSec, currentEx.name);
      }

      showToast(`Série ajoutée : ${entry.weightKg} kg × ${entry.reps}`, 'success');
      renderWorkoutView(container, ctx);
    });
  } else {
    // Cardio bindings
    const refreshSimplePreview = () => {
      const p = computeSimpleCardioPreview(cardioMeta, bodyWeightKg);
      const banner = container.querySelector('#cardioSimplePreview');
      if (!banner) return;
      banner.innerHTML = `
        ${cardioMeta.supportsSpeed ? `
          <span>Allure : <strong>${formatPace(p.pace)}</strong>${p.speedKmh > 0 ? ` (${p.speedKmh} km/h)` : ''}</span>
        ` : `
          <span>Durée : <strong>${p.durSec > 0 ? formatDuration(p.durSec) : '—'}</strong></span>
        `}
        <span>${p.calories !== null ? `~<strong>${p.calories} kcal</strong>` : (bodyWeightKg ? '— kcal' : 'Poids non défini')}</span>
      `;
    };

    const refreshBlocksPreview = () => {
      const tot = computeCardioBlocksTotals(formState.blocks, cardioMeta.id, formState.rpe, bodyWeightKg);
      tot.blocks.forEach((computed, idx) => {
        const el = container.querySelector(`[data-block-summary="${idx}"]`);
        const blk = formState.blocks[idx];
        if (!el || !blk) return;
        el.innerHTML = `
          ${blk.inputMode === 'speed'
            ? `Distance calculée : <strong>${computed.distanceKm} km</strong>`
            : `Vitesse calculée : <strong>${computed.speedKmh} km/h</strong>`}
          ${computed.calories !== null ? ` · ~${computed.calories} kcal` : ''}
        `;
      });
      const banner = container.querySelector('#cardioBlocksPreview');
      if (banner) {
        banner.innerHTML = `
          <span>Total : <strong>${formatDuration(tot.totalDurationSec)}</strong> · <strong>${tot.totalDistanceKm} km</strong> (${tot.avgSpeedKmh || '—'} km/h)</span>
          <span>${tot.calories !== null ? `~<strong>${tot.calories} kcal</strong>` : (bodyWeightKg ? '— kcal' : 'Poids non défini')}</span>
        `;
      }
    };

    container.querySelector('#cardioTypeSelect')?.addEventListener('change', async (e) => {
      formState.cardioExerciseId = e.target.value;
      await actions.saveSettings({ lastRunTypeId: formState.cardioExerciseId });
      renderWorkoutView(container, ctx);
    });

    container.querySelectorAll('[data-cardio-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        formState.cardioEntryMode = btn.dataset.cardioMode;
        renderWorkoutView(container, ctx);
      });
    });

    container.querySelector('#distanceInput')?.addEventListener('input', (e) => {
      formState.distanceKm = e.target.value;
      refreshSimplePreview();
    });
    container.querySelector('#durationInput')?.addEventListener('input', (e) => {
      formState.durationText = e.target.value;
      refreshSimplePreview();
    });

    // Block controls
    container.querySelector('#addBlockBtn')?.addEventListener('click', () => {
      const lastBlk = formState.blocks[formState.blocks.length - 1];
      formState.blocks.push({
        durationMin: lastBlk?.durationMin || '15',
        inputMode: lastBlk?.inputMode || 'speed',
        speedKmh: lastBlk?.speedKmh || '12',
        distanceKm: lastBlk?.distanceKm || ''
      });
      renderWorkoutView(container, ctx);
    });

    container.querySelectorAll('[data-block-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.blockToggle);
        const blk = formState.blocks[idx];
        if (!blk) return;
        blk.inputMode = blk.inputMode === 'speed' ? 'distance' : 'speed';
        renderWorkoutView(container, ctx);
      });
    });

    container.querySelectorAll('[data-block-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.blockRemove);
        if (formState.blocks.length <= 1) return;
        formState.blocks.splice(idx, 1);
        renderWorkoutView(container, ctx);
      });
    });

    container.querySelectorAll('[data-block-dur]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const idx = Number(inp.dataset.blockDur);
        if (formState.blocks[idx]) {
          formState.blocks[idx].durationMin = e.target.value;
          refreshBlocksPreview();
        }
      });
    });

    container.querySelectorAll('[data-block-val]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const idx = Number(inp.dataset.blockVal);
        const blk = formState.blocks[idx];
        if (!blk) return;
        if (blk.inputMode === 'speed') blk.speedKmh = e.target.value;
        else blk.distanceKm = e.target.value;
        refreshBlocksPreview();
      });
    });

    container.querySelectorAll('[data-rpe]').forEach((btn) => {
      btn.addEventListener('click', () => {
        formState.rpe = Number(btn.dataset.rpe);
        container.querySelectorAll('[data-rpe]').forEach((b) => b.classList.remove('is-selected'));
        btn.classList.add('is-selected');
        if (useBlocks) refreshBlocksPreview();
        else refreshSimplePreview();
      });
    });

    container.querySelectorAll('[data-cardio-feeling]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tag = btn.dataset.cardioFeeling;
        const idx = formState.cardioFeelingTags.indexOf(tag);
        if (idx >= 0) {
          formState.cardioFeelingTags.splice(idx, 1);
          btn.classList.remove('is-selected');
        } else {
          formState.cardioFeelingTags.push(tag);
          btn.classList.add('is-selected');
        }
      });
    });

    container.querySelector('#cardioNoteInput')?.addEventListener('input', (e) => {
      formState.cardioNote = e.target.value;
    });

    container.querySelector('#cardioForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();

      let distanceKm = 0;
      let durationSec = 0;
      let avgSpeedKmh = 0;
      let paceSecPerKm = 0;
      let caloriesEst = null;
      let blocks = [];

      if (useBlocks) {
        const tot = computeCardioBlocksTotals(formState.blocks, cardioMeta.id, formState.rpe, bodyWeightKg);
        if (tot.totalDurationSec <= 0 || tot.totalDistanceKm <= 0) {
          showToast('Renseigne une durée et une vitesse/distance pour tes périodes.', 'warning');
          return;
        }
        distanceKm = tot.totalDistanceKm;
        durationSec = tot.totalDurationSec;
        avgSpeedKmh = tot.avgSpeedKmh;
        paceSecPerKm = tot.paceSecPerKm;
        caloriesEst = tot.calories;
        blocks = tot.blocks;
      } else {
        const p = computeSimpleCardioPreview(cardioMeta, bodyWeightKg);
        if (p.durSec <= 0) {
          showToast('Entre une durée valide (ex: 32:45 ou 45).', 'warning');
          return;
        }
        if (cardioMeta.supportsSpeed && formState.distanceKm.trim() !== '' && p.distKm <= 0) {
          showToast('Entre une distance valide (ou laisse vide).', 'warning');
          return;
        }
        distanceKm = Math.round(p.distKm * 100) / 100;
        durationSec = p.durSec;
        avgSpeedKmh = p.speedKmh;
        paceSecPerKm = p.pace;
        caloriesEst = p.calories;
      }

      const entry = {
        id: uid('run'),
        workoutId: `wk-${formState.selectedDate}`,
        date: formState.selectedDate,
        exerciseId: currentCardioEx?.id || 'ex-run-easy',
        cardioType: cardioMeta.id,
        distanceKm,
        durationSec,
        paceSecPerKm,
        avgSpeedKmh,
        caloriesEst,
        blocks,
        rpe: formState.rpe,
        feelingTags: [...formState.cardioFeelingTags],
        note: formState.cardioNote.trim(),
        completedAt: new Date().toISOString()
      };

      await actions.addRun(entry);
      formState.distanceKm = '';
      formState.durationText = '';
      formState.cardioFeelingTags = [];
      formState.cardioNote = '';

      const msgParts = [`${currentCardioEx?.name || 'Cardio'} : ${formatDuration(durationSec)}`];
      if (distanceKm > 0) msgParts.push(`${distanceKm} km`);
      if (caloriesEst) msgParts.push(`~${caloriesEst} kcal`);
      showToast(msgParts.join(' · '), 'success');
      renderWorkoutView(container, ctx);
    });
  }

  // Edit set modal
  container.querySelectorAll('[data-edit-set]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = state.sets.find((s) => s.id === btn.dataset.editSet);
      if (!target) return;
      openModal({
        title: 'Modifier la série',
        contentHtml: `
          <form class="stack-md" id="editSetForm">
            <div class="grid-2">
              <div class="field">
                <span class="field-label">Poids (kg)</span>
                <input class="input" name="weightKg" type="text" inputmode="decimal" value="${escapeHtml(target.weightKg)}" required>
              </div>
              <div class="field">
                <span class="field-label">Reps</span>
                <input class="input" name="reps" type="number" min="1" value="${escapeHtml(target.reps)}" required>
              </div>
            </div>
            <div class="field">
              <span class="field-label">RIR</span>
              <select class="select" name="rir">
                ${RIR_OPTIONS.map((o) => `<option value="${o.value}" ${Number(target.rir) === o.value ? 'selected' : ''}>RIR ${o.label}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <span class="field-label">Commentaire</span>
              <textarea class="textarea" name="note">${escapeHtml(target.note || '')}</textarea>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn btn-secondary" data-close>Annuler</button>
              <button type="submit" class="btn btn-primary">Enregistrer</button>
            </div>
          </form>
        `,
        onBind(sheet, close) {
          sheet.querySelector('[data-close]').onclick = close;
          sheet.querySelector('#editSetForm').onsubmit = async (ev) => {
            ev.preventDefault();
            const fd = new FormData(ev.target);
            const updated = {
              ...target,
              weightKg: Number(String(fd.get('weightKg')).replace(',', '.')),
              reps: Math.round(Number(fd.get('reps'))),
              rir: Number(fd.get('rir')),
              note: String(fd.get('note') || '').trim()
            };
            await actions.updateSet(updated);
            close();
            showToast('Série mise à jour', 'success');
            renderWorkoutView(container, ctx);
          };
        }
      });
    });
  });

  // Delete set / cardio entry
  container.querySelectorAll('[data-delete-set]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Supprimer la série ?',
        message: 'Cette série sera retirée de ton historique et de tes graphiques.',
        confirmLabel: 'Supprimer',
        danger: true
      });
      if (!ok) return;
      await actions.deleteSet(btn.dataset.deleteSet);
      showToast('Série supprimée', 'info');
      renderWorkoutView(container, ctx);
    });
  });

  container.querySelectorAll('[data-delete-run]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Supprimer la séance cardio ?',
        message: 'Cette séance sera retirée de ton historique.',
        confirmLabel: 'Supprimer',
        danger: true
      });
      if (!ok) return;
      await actions.deleteRun(btn.dataset.deleteRun);
      showToast('Séance supprimée', 'info');
      renderWorkoutView(container, ctx);
    });
  });
}
