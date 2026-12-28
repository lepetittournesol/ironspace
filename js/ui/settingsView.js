/* Vue Réglages : catalogue d'exercices modifiable, tags de feeling, préférences minuteur, Export/Import JSON & CSV. */

import { uid, formatRestTime, daysSince, formatFullDate, getExerciseMuscles } from '../calc.js';
import { MUSCLE_GROUPS, LEGACY_MUSCLE_MAP, CARDIO_TYPES } from '../seed.js';
import { exportJsonBackup, importJsonBackup, exportSetsCsv, exportRunsCsv } from '../export.js';
import { icon, escapeHtml } from './icons.js';
import { openModal, confirmDialog, showToast } from './toast.js';
import { restTimer } from '../timer.js';

export function renderSettingsView(container, ctx) {
  const { state, db, actions } = ctx;
  const lastBackupDays = daysSince(state.settings.lastBackupAt);
  const exercisesSorted = [...state.exercises].sort((a, b) => {
    if (a.category !== b.category) return a.category === 'strength' ? -1 : 1;
    return a.name.localeCompare(b.name, 'fr');
  });

  container.innerHTML = `
    <div class="stack-md">
      <!-- Data & Security -->
      <div class="card stack-md">
        <div class="card-header" style="margin-bottom:0;">
          <div>
            <h2 class="card-title">Données &amp; Sauvegarde locale</h2>
            <p class="card-subtitle">
              ${state.sets.length} série(s) · ${state.runs.length} sortie(s) · ${state.manualPRs.length} PR manuel(s)
            </p>
          </div>
        </div>

        <div class="alert-banner ${lastBackupDays !== null && lastBackupDays <= state.settings.backupReminderDays ? 'is-ok' : ''}">
          <div>
            ${state.settings.lastBackupAt
              ? `Dernière sauvegarde JSON : <strong>il y a ${lastBackupDays} jour(s)</strong> (${formatFullDate(state.settings.lastBackupAt)})`
              : `<strong>Aucune sauvegarde JSON</strong> effectuée. Pense à exporter dans Fichiers / iCloud Drive !`}
          </div>
        </div>

        <div class="grid-2">
          <button type="button" class="btn btn-primary" id="exportJsonBtn">
            ${icon('download')} Exporter JSON
          </button>
          <button type="button" class="btn btn-secondary" id="importJsonBtn">
            ${icon('upload')} Importer JSON
          </button>
        </div>
        <input type="file" id="importFileInput" accept=".json,application/json" hidden>

        <div class="grid-2">
          <button type="button" class="btn btn-secondary btn-sm" id="exportSetsCsvBtn">
            ${icon('download')} CSV Muscu
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="exportRunsCsvBtn">
            ${icon('download')} CSV Cardio
          </button>
        </div>
      </div>

      <!-- Profil / Poids corporel (optionnel, Cardio uniquement) -->
      <div class="card stack-sm">
        <div class="card-header" style="margin-bottom:4px;">
          <div>
            <h2 class="card-title">Poids corporel (Cardio uniquement)</h2>
            <p class="card-subtitle">Optionnel — sert uniquement aux kcal estimées en Cardio (aucun calcul de calories en musculation)</p>
          </div>
        </div>
        <form class="row" id="bodyWeightForm">
          <input class="input grow" id="bodyWeightInput" type="text" inputmode="decimal" placeholder="Poids en kg (ex: 75)" value="${state.settings.bodyWeightKg ? escapeHtml(state.settings.bodyWeightKg) : ''}">
          <button type="submit" class="btn btn-primary btn-sm">Enregistrer</button>
        </form>
      </div>

      <!-- Timer & Audio Preferences -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">${icon('timer')} Minuteur &amp; alertes</h2>
        </div>

        <div class="switch-row">
          <div>
            <div style="font-weight:600;">Lancement auto après série</div>
            <div class="small muted">Démarre le repos dès la validation</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="optAutoTimer" ${state.settings.autoStartTimer ? 'checked' : ''}>
            <span class="switch-slider"></span>
          </label>
        </div>

        <div class="switch-row">
          <div>
            <div style="font-weight:600;">Alerte sonore (Web Audio)</div>
            <div class="small muted">Bip de fin quand l'app est ouverte</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="optSound" ${state.settings.soundEnabled ? 'checked' : ''}>
            <span class="switch-slider"></span>
          </label>
        </div>

        <div class="mt-2">
          <button type="button" class="btn btn-secondary btn-sm" id="testSoundBtn">Tester le bip sonore</button>
        </div>
      </div>

      <!-- Feeling Tags -->
      <div class="card stack-sm">
        <div class="card-header" style="margin-bottom:4px;">
          <div>
            <h2 class="card-title">Tags de sensation (Feeling)</h2>
            <p class="card-subtitle">Personnalise tes boutons rapides</p>
          </div>
        </div>
        <div class="chip-group">
          ${(state.settings.feelingTags || []).map((t) => `
            <span class="chip is-feeling is-selected" style="display:inline-flex; align-items:center; gap:6px;">
              ${escapeHtml(t.label)}
              <button type="button" data-del-tag="${escapeHtml(t.id)}" style="background:none;border:none;color:inherit;cursor:pointer;padding:0;font-weight:800;" aria-label="Supprimer">×</button>
            </span>
          `).join('')}
        </div>
        <form class="row mt-1" id="addTagForm">
          <input class="input grow" id="newTagInput" type="text" placeholder="Nouveau tag (ex: Explosif, Léger…)">
          <button type="submit" class="btn btn-secondary">${icon('plus')}</button>
        </form>
      </div>

      <!-- Editable Exercise Catalog -->
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${icon('dumbbell')} Catalogue d'exercices (${exercisesSorted.length})</h2>
            <p class="card-subtitle">Temps de repos par défaut et muscles associés</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="addExerciseBtn">
            ${icon('plus')} Ajouter
          </button>
        </div>

        <div class="list">
          ${exercisesSorted.map((ex) => {
            const { primary, secondary } = getExerciseMuscles(ex, LEGACY_MUSCLE_MAP);
            const primaryLabel = MUSCLE_GROUPS.find((g) => g.id === primary)?.label || primary;
            const secondaryLabel = MUSCLE_GROUPS.find((g) => g.id === secondary)?.label || secondary;
            const cardioLabel = CARDIO_TYPES.find((c) => c.id === ex.cardioType)?.label;
            return `
            <div class="list-item">
              <div class="grow">
                <div class="list-item-title">${escapeHtml(ex.name)}</div>
                <div class="list-item-meta">
                  ${ex.category === 'cardio' ? `Cardio${cardioLabel ? ` (${cardioLabel})` : ''}` : 'Musculation'}
                  ${ex.defaultRestSec > 0 ? ` · Repos ${formatRestTime(ex.defaultRestSec)}` : ''}
                </div>
                ${(primary || secondary) ? `
                  <div class="row-wrap mt-1">
                    ${primary ? `<span class="tag is-accent">Princ: ${escapeHtml(primaryLabel)}</span>` : ''}
                    ${secondary ? `<span class="tag">Sec: ${escapeHtml(secondaryLabel)}</span>` : ''}
                  </div>
                ` : ''}
              </div>
              <div class="row">
                <button type="button" class="icon-btn is-sm" data-edit-ex="${escapeHtml(ex.id)}" title="Modifier">${icon('edit')}</button>
                <button type="button" class="icon-btn is-sm" data-delete-ex="${escapeHtml(ex.id)}" title="Supprimer">${icon('trash')}</button>
              </div>
            </div>
          `;
          }).join('')}
        </div>
      </div>

      <!-- Danger zone -->
      <div class="card">
        <h2 class="card-title" style="color:var(--danger);">Zone avancée</h2>
        <p class="small muted mt-1">Réinitialise les données d'entraînement (pense à exporter un JSON avant !).</p>
        <button type="button" class="btn btn-danger btn-sm mt-2" id="wipeDataBtn">
          ${icon('trash')} Effacer historique (séries, cardio, PR)
        </button>
        <p class="small dim mt-3">IronPace V1.3.2 — Stockage 100 % local (IndexedDB v2) · Planning Matin/Aprem + Cardio blocs/calories + Ma semaine.</p>
      </div>
    </div>
  `;

  // Exports
  container.querySelector('#exportJsonBtn')?.addEventListener('click', () => actions.triggerBackup());
  container.querySelector('#exportSetsCsvBtn')?.addEventListener('click', () => {
    exportSetsCsv(state.sets, state.exercises);
    showToast('CSV Musculation exporté', 'success');
  });
  container.querySelector('#exportRunsCsvBtn')?.addEventListener('click', () => {
    exportRunsCsv(state.runs);
    showToast('CSV Cardio exporté', 'success');
  });

  container.querySelector('#bodyWeightForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = container.querySelector('#bodyWeightInput')?.value.trim() || '';
    if (!raw) {
      await actions.saveSettings({ bodyWeightKg: null });
      showToast('Poids retiré (estimation calories masquée)', 'info');
      return;
    }
    const val = Number(raw.replace(',', '.'));
    if (Number.isNaN(val) || val < 25 || val > 300) {
      showToast('Entre un poids valide entre 25 et 300 kg.', 'warning');
      return;
    }
    await actions.saveSettings({ bodyWeightKg: Math.round(val * 10) / 10 });
    showToast(`Poids enregistré : ${Math.round(val * 10) / 10} kg`, 'success');
  });

  // Import JSON
  const fileInput = container.querySelector('#importFileInput');
  container.querySelector('#importJsonBtn')?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    fileInput.value = '';
    if (!file) return;

    openModal({
      title: 'Importer la sauvegarde JSON',
      contentHtml: `
        <p class="muted" style="margin:0;">Fichier sélectionné : <strong>${escapeHtml(file.name)}</strong></p>
        <p class="small dim mt-2">
          <strong>Fusionner</strong> conserve tes données actuelles et ajoute/met à jour celles du fichier.<br>
          <strong>Remplacer</strong> efface la base locale et restaure exactement le fichier.
        </p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-mode="cancel">Annuler</button>
          <button type="button" class="btn btn-primary" data-mode="merge">Fusionner</button>
          <button type="button" class="btn btn-danger" data-mode="replace">Remplacer</button>
        </div>
      `,
      onBind(sheet, close) {
        sheet.querySelector('[data-mode="cancel"]').onclick = close;
        const doImport = async (mode) => {
          close();
          try {
            const summary = await importJsonBackup(file, db, mode);
            await actions.reloadAll();
            showToast(`Import OK : ${summary.sets} séries, ${summary.runs} courses`, 'success', 3400);
            renderSettingsView(container, ctx);
          } catch (err) {
            showToast(err.message || 'Erreur lors de l’import JSON.', 'error', 4000);
          }
        };
        sheet.querySelector('[data-mode="merge"]').onclick = () => doImport('merge');
        sheet.querySelector('[data-mode="replace"]').onclick = () => doImport('replace');
      }
    });
  });

  // Timer switches
  container.querySelector('#optAutoTimer')?.addEventListener('change', async (e) => {
    await actions.saveSettings({ autoStartTimer: e.target.checked });
  });
  container.querySelector('#optSound')?.addEventListener('change', async (e) => {
    await actions.saveSettings({ soundEnabled: e.target.checked });
    restTimer.configure({ soundEnabled: e.target.checked });
  });
  container.querySelector('#testSoundBtn')?.addEventListener('click', () => {
    restTimer.unlockAudio();
    restTimer.configure({ soundEnabled: true });
    restTimer.playBeep();
    restTimer.configure({ soundEnabled: state.settings.soundEnabled });
  });

  // Feeling tags CRUD
  container.querySelector('#addTagForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = container.querySelector('#newTagInput');
    const label = input.value.trim();
    if (!label) return;
    const id = label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
    const current = state.settings.feelingTags || [];
    if (current.some((t) => t.id === id)) {
      showToast('Ce tag existe déjà.', 'warning');
      return;
    }
    await actions.saveSettings({ feelingTags: [...current, { id, label }] });
    renderSettingsView(container, ctx);
  });

  container.querySelectorAll('[data-del-tag]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.delTag;
      const next = (state.settings.feelingTags || []).filter((t) => t.id !== id);
      await actions.saveSettings({ feelingTags: next });
      renderSettingsView(container, ctx);
    });
  });

  // Exercise modal (create/edit)
  const openExerciseModal = (existing = null) => {
    const { primary, secondary } = getExerciseMuscles(existing, LEGACY_MUSCLE_MAP);
    const isCardio = existing?.category === 'cardio';
    openModal({
      title: existing ? 'Modifier l’exercice' : 'Nouvel exercice',
      contentHtml: `
        <form class="stack-md" id="exerciseForm">
          <div class="field">
            <span class="field-label">Nom</span>
            <input class="input" name="name" type="text" required value="${escapeHtml(existing?.name || '')}" placeholder="ex: Hip Thrust">
          </div>
          <div class="grid-2">
            <div class="field">
              <span class="field-label">Catégorie</span>
              <select class="select" name="category" id="exCategorySelect">
                <option value="strength" ${!isCardio ? 'selected' : ''}>Musculation</option>
                <option value="cardio" ${isCardio ? 'selected' : ''}>Cardio</option>
              </select>
            </div>
            <div class="field">
              <span class="field-label">Repos par défaut (sec)</span>
              <input class="input" name="defaultRestSec" type="number" min="0" step="15" value="${escapeHtml(existing?.defaultRestSec ?? 90)}">
            </div>
          </div>

          <div class="field" id="exCardioTypeWrap" ${!isCardio ? 'hidden' : ''}>
            <span class="field-label">Type de cardio (pour MET &amp; calories)</span>
            <select class="select" name="cardioType">
              ${CARDIO_TYPES.map((ct) => `
                <option value="${escapeHtml(ct.id)}" ${(existing?.cardioType || 'run') === ct.id ? 'selected' : ''}>${escapeHtml(ct.label)}</option>
              `).join('')}
            </select>
          </div>

          <div class="grid-2" id="exMusclesWrap" ${isCardio ? 'hidden' : ''}>
            <div class="field">
              <span class="field-label">Muscle principal (1 max)</span>
              <select class="select" name="primaryMuscle">
                <option value="">— Aucun —</option>
                ${MUSCLE_GROUPS.map((m) => `
                  <option value="${escapeHtml(m.id)}" ${primary === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>
                `).join('')}
              </select>
            </div>
            <div class="field">
              <span class="field-label">Secondaire (0 ou 1)</span>
              <select class="select" name="secondaryMuscle">
                <option value="">— Aucun —</option>
                ${MUSCLE_GROUPS.map((m) => `
                  <option value="${escapeHtml(m.id)}" ${secondary === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>
                `).join('')}
              </select>
            </div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" data-close>Annuler</button>
            <button type="submit" class="btn btn-primary">${existing ? 'Enregistrer' : 'Créer'}</button>
          </div>
        </form>
      `,
      onBind(sheet, close) {
        sheet.querySelector('[data-close]').onclick = close;
        const catSel = sheet.querySelector('#exCategorySelect');
        const cardioWrap = sheet.querySelector('#exCardioTypeWrap');
        const musclesWrap = sheet.querySelector('#exMusclesWrap');
        catSel.addEventListener('change', () => {
          const c = catSel.value === 'cardio';
          cardioWrap.hidden = !c;
          musclesWrap.hidden = c;
        });

        sheet.querySelector('#exerciseForm').onsubmit = async (ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.target);
          const name = String(fd.get('name') || '').trim();
          if (!name) return;
          const cat = String(fd.get('category') || 'strength');
          const pMuscle = cat === 'cardio' ? '' : String(fd.get('primaryMuscle') || '');
          let sMuscle = cat === 'cardio' ? '' : String(fd.get('secondaryMuscle') || '');
          if (sMuscle === pMuscle) sMuscle = '';

          const exercise = {
            id: existing?.id || uid('ex'),
            name,
            category: cat,
            cardioType: cat === 'cardio' ? String(fd.get('cardioType') || 'run') : undefined,
            defaultRestSec: Math.max(0, Math.round(Number(fd.get('defaultRestSec')) || 0)),
            primaryMuscle: pMuscle,
            secondaryMuscle: sMuscle
          };
          await actions.saveExercise(exercise);
          close();
          showToast(existing ? 'Exercice mis à jour' : 'Exercice ajouté', 'success');
          renderSettingsView(container, ctx);
        };
      }
    });
  };

  container.querySelector('#addExerciseBtn')?.addEventListener('click', () => openExerciseModal(null));
  container.querySelectorAll('[data-edit-ex]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ex = state.exercises.find((e) => e.id === btn.dataset.editEx);
      if (ex) openExerciseModal(ex);
    });
  });
  container.querySelectorAll('[data-delete-ex]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ex = state.exercises.find((e) => e.id === btn.dataset.deleteEx);
      if (!ex) return;
      const ok = await confirmDialog({
        title: `Supprimer « ${ex.name} » ?`,
        message: 'L’exercice sera retiré du catalogue (les anciennes séries restent conservées dans ta base).',
        confirmLabel: 'Supprimer',
        danger: true
      });
      if (!ok) return;
      await actions.deleteExercise(ex.id);
      showToast('Exercice supprimé', 'info');
      renderSettingsView(container, ctx);
    });
  });

  // Wipe history
  container.querySelector('#wipeDataBtn')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Effacer tout l’historique ?',
      message: 'Supprime toutes les séries, courses et PR manuels. Ton catalogue d’exercices et tes réglages seront conservés.',
      confirmLabel: 'Tout effacer',
      danger: true
    });
    if (!ok) return;
    await actions.wipeHistory();
    showToast('Historique effacé', 'info');
    renderSettingsView(container, ctx);
  });
}
