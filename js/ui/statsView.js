/* Vue Évolution : graphiques Chart.js + filtres par exercice / type de cardio / RIR / RPE / feeling. */

import {
  filterSets, filterRuns, aggregateStrengthSeries, aggregateRunSeries,
  formatPace, formatDuration, formatFullDate, round1
} from '../calc.js';
import { RIR_OPTIONS, RPE_OPTIONS, CARDIO_TYPES } from '../seed.js';
import { icon, escapeHtml } from './icons.js';

let activeChart = null;

const statsFilter = {
  tab: 'strength', // 'strength' | 'cardio'
  exerciseId: '',
  strengthMetric: 'est1RM', // 'est1RM' | 'maxWeight' | 'volume'
  rir: '',
  cardioType: '', // '' = tous
  runMetric: 'pace', // 'pace' | 'distance' | 'duration' | 'calories'
  rpe: '',
  feelingTag: ''
};

function destroyChart() {
  if (activeChart) {
    activeChart.destroy();
    activeChart = null;
  }
}

export function renderStatsView(container, ctx) {
  const { state } = ctx;
  destroyChart();

  const strengthExercises = state.exercises
    .filter((e) => e.category !== 'cardio')
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  // Sélection par défaut : premier exercice qui a des séries, sinon le premier du catalogue
  if (statsFilter.tab === 'strength' && !statsFilter.exerciseId) {
    const usedIds = new Set(state.sets.map((s) => s.exerciseId));
    const firstUsed = strengthExercises.find((e) => usedIds.has(e.id));
    statsFilter.exerciseId = firstUsed?.id || strengthExercises[0]?.id || '';
  }

  const filteredSets = filterSets(state.sets, {
    exerciseId: statsFilter.exerciseId,
    rir: statsFilter.rir,
    feelingTag: statsFilter.feelingTag
  });

  const filteredRuns = filterRuns(state.runs, {
    cardioType: statsFilter.cardioType,
    rpe: statsFilter.rpe,
    feelingTag: statsFilter.feelingTag
  });

  const strengthSeries = aggregateStrengthSeries(filteredSets, statsFilter.strengthMetric);
  const runSeries = aggregateRunSeries(filteredRuns, statsFilter.runMetric);

  const metricLabelMap = {
    est1RM: '1RM estimé (kg)',
    maxWeight: 'Charge max (kg)',
    volume: 'Volume total (kg)',
    pace: 'Allure (min/km)',
    distance: 'Distance (km)',
    duration: 'Durée (min)',
    calories: 'Calories estimées (kcal)'
  };

  const hasChartJs = typeof window.Chart === 'function';
  const currentSeries = statsFilter.tab === 'strength' ? strengthSeries : runSeries;
  const currentMetric = statsFilter.tab === 'strength' ? statsFilter.strengthMetric : statsFilter.runMetric;
  const currentMetricLabel = metricLabelMap[currentMetric];

  const validVals = currentSeries.values.filter((v) => v !== null && v !== undefined && !Number.isNaN(v));
  const bestVal = validVals.length
    ? (currentMetric === 'pace' ? Math.min(...validVals) : Math.max(...validVals))
    : null;
  const lastVal = validVals.length ? validVals[validVals.length - 1] : null;

  const formatStatVal = (v) => {
    if (v === null || v === undefined) return '—';
    if (currentMetric === 'pace') return formatPace(v * 60);
    if (currentMetric === 'duration') return `${round1(v)} min`;
    if (currentMetric === 'distance') return `${round1(v)} km`;
    if (currentMetric === 'calories') return `${Math.round(v)} kcal`;
    return `${round1(v)} kg`;
  };

  container.innerHTML = `
    <div class="stack-md">
      <!-- Switch Muscu / Cardio -->
      <div class="card stack-md">
        <div class="segmented">
          <button type="button" class="seg-btn ${statsFilter.tab === 'strength' ? 'is-active' : ''}" data-stab="strength">
            ${icon('dumbbell')} Musculation
          </button>
          <button type="button" class="seg-btn ${statsFilter.tab === 'cardio' ? 'is-active' : ''}" data-stab="cardio">
            ${icon('run')} Cardio
          </button>
        </div>

        ${statsFilter.tab === 'strength' ? `
          <div class="field">
            <span class="field-label">Exercice</span>
            <select id="statExerciseSelect" class="select">
              ${strengthExercises.map((ex) => `
                <option value="${escapeHtml(ex.id)}" ${ex.id === statsFilter.exerciseId ? 'selected' : ''}>
                  ${escapeHtml(ex.name)}
                </option>
              `).join('')}
            </select>
          </div>

          <div class="segmented cols-3">
            <button type="button" class="seg-btn ${statsFilter.strengthMetric === 'est1RM' ? 'is-active' : ''}" data-smetric="est1RM">1RM Epley</button>
            <button type="button" class="seg-btn ${statsFilter.strengthMetric === 'maxWeight' ? 'is-active' : ''}" data-smetric="maxWeight">Charge max</button>
            <button type="button" class="seg-btn ${statsFilter.strengthMetric === 'volume' ? 'is-active' : ''}" data-smetric="volume">Volume</button>
          </div>

          <div class="grid-2">
            <div class="field">
              <span class="field-label">Filtre RIR</span>
              <select id="statRirSelect" class="select">
                <option value="">Tous les RIR</option>
                ${RIR_OPTIONS.map((o) => `
                  <option value="${o.value}" ${String(statsFilter.rir) === String(o.value) ? 'selected' : ''}>RIR ${o.label}</option>
                `).join('')}
              </select>
            </div>
            <div class="field">
              <span class="field-label">Filtre Feeling</span>
              <select id="statFeelingSelect" class="select">
                <option value="">Tous</option>
                ${(state.settings.feelingTags || []).map((t) => `
                  <option value="${escapeHtml(t.id)}" ${statsFilter.feelingTag === t.id ? 'selected' : ''}>${escapeHtml(t.label)}</option>
                `).join('')}
              </select>
            </div>
          </div>
        ` : `
          <div class="field">
            <span class="field-label">Activité cardio</span>
            <select id="statCardioTypeSelect" class="select">
              <option value="">Toutes les activités</option>
              ${CARDIO_TYPES.map((ct) => `
                <option value="${escapeHtml(ct.id)}" ${statsFilter.cardioType === ct.id ? 'selected' : ''}>${escapeHtml(ct.label)}</option>
              `).join('')}
            </select>
          </div>

          <div class="segmented cols-4">
            <button type="button" class="seg-btn ${statsFilter.runMetric === 'pace' ? 'is-active' : ''}" data-rmetric="pace">Allure</button>
            <button type="button" class="seg-btn ${statsFilter.runMetric === 'distance' ? 'is-active' : ''}" data-rmetric="distance">Distance</button>
            <button type="button" class="seg-btn ${statsFilter.runMetric === 'duration' ? 'is-active' : ''}" data-rmetric="duration">Durée</button>
            <button type="button" class="seg-btn ${statsFilter.runMetric === 'calories' ? 'is-active' : ''}" data-rmetric="calories">Kcal</button>
          </div>

          <div class="grid-2">
            <div class="field">
              <span class="field-label">Filtre RPE</span>
              <select id="statRpeSelect" class="select">
                <option value="">Tous les RPE</option>
                ${RPE_OPTIONS.map((o) => `
                  <option value="${o.value}" ${String(statsFilter.rpe) === String(o.value) ? 'selected' : ''}>RPE ${o.label}</option>
                `).join('')}
              </select>
            </div>
            <div class="field">
              <span class="field-label">Filtre Feeling</span>
              <select id="statFeelingSelect" class="select">
                <option value="">Tous</option>
                ${(state.settings.feelingTags || []).map((t) => `
                  <option value="${escapeHtml(t.id)}" ${statsFilter.feelingTag === t.id ? 'selected' : ''}>${escapeHtml(t.label)}</option>
                `).join('')}
              </select>
            </div>
          </div>
        `}
      </div>

      <!-- KPIs -->
      <div class="grid-3">
        <div class="kpi-tile">
          <span class="kpi-label">Points</span>
          <span class="kpi-value">${currentSeries.labels.length}</span>
          <span class="kpi-meta">${statsFilter.tab === 'strength' ? `${filteredSets.length} série(s)` : `${filteredRuns.length} sortie(s)`}</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-label">Dernier</span>
          <span class="kpi-value is-accent">${formatStatVal(lastVal)}</span>
          <span class="kpi-meta">${currentSeries.dates.length ? formatFullDate(currentSeries.dates[currentSeries.dates.length - 1]) : ''}</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-label">Meilleur</span>
          <span class="kpi-value is-success">${formatStatVal(bestVal)}</span>
          <span class="kpi-meta">${currentMetric === 'pace' ? 'plus rapide' : 'max'}</span>
        </div>
      </div>

      <!-- Chart Card -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">${icon('chart')} ${escapeHtml(currentMetricLabel)}</h2>
        </div>

        ${currentSeries.labels.length === 0 ? `
          <div class="empty-state">
            <strong>Pas encore de données pour ces filtres</strong>
            Enregistre des séances ou assouplis les filtres RIR / feeling.
          </div>
        ` : hasChartJs ? `
          <div class="chart-wrap">
            <canvas id="evolutionChart"></canvas>
          </div>
          ${currentMetric === 'pace' ? `<p class="small dim mt-1">Axe inversé : plus la courbe monte, plus ton allure est rapide.</p>` : ''}
        ` : `
          <div class="alert-banner">
            Chart.js n'est pas encore en cache hors ligne. Voici le tableau de tes valeurs :
          </div>
        `}

        ${currentSeries.labels.length > 0 ? `
          <div class="divider"></div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Valeur</th>
                <th>Détail</th>
              </tr>
            </thead>
            <tbody>
              ${[...currentSeries.raw].reverse().slice(0, 12).map((row, idx) => {
                const origIdx = currentSeries.raw.length - 1 - idx;
                const val = currentSeries.values[origIdx];
                const detail = statsFilter.tab === 'strength'
                  ? `${row.setsCount} série(s)`
                  : `${row.distanceKm > 0 ? `${row.distanceKm} km · ` : ''}${formatDuration(row.durationSec)}${row.caloriesEst ? ` · ~${row.caloriesEst} kcal` : ''}`;
                return `
                  <tr>
                    <td>${formatFullDate(row.date)}</td>
                    <td><strong>${formatStatVal(val)}</strong></td>
                    <td class="muted">${escapeHtml(detail)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        ` : ''}
      </div>
    </div>
  `;

  // Render Chart.js graph if available and data exists
  if (hasChartJs && currentSeries.labels.length > 0) {
    const canvas = container.querySelector('#evolutionChart');
    if (canvas) {
      const accentColor = statsFilter.tab === 'strength' ? '#38bdf8' : '#22c55e';
      const fillColor = statsFilter.tab === 'strength' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(34, 197, 94, 0.14)';

      activeChart = new window.Chart(canvas, {
        type: 'line',
        data: {
          labels: currentSeries.labels,
          datasets: [{
            label: currentMetricLabel,
            data: currentSeries.values,
            borderColor: accentColor,
            backgroundColor: fillColor,
            borderWidth: 2.5,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: accentColor,
            fill: true,
            tension: 0.28,
            spanGaps: true
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              borderColor: '#334569',
              borderWidth: 1,
              titleColor: '#f1f5f9',
              bodyColor: accentColor,
              callbacks: {
                label: (c) => ` ${formatStatVal(c.parsed.y)}`
              }
            }
          },
          scales: {
            x: {
              ticks: { color: '#94a3b8', maxRotation: 0, autoSkipPadding: 14 },
              grid: { color: 'rgba(148, 163, 184, 0.08)' }
            },
            y: {
              reverse: currentMetric === 'pace',
              ticks: {
                color: '#94a3b8',
                callback: (val) => currentMetric === 'pace' ? formatPace(val * 60).replace(' /km', '') : val
              },
              grid: { color: 'rgba(148, 163, 184, 0.1)' }
            }
          }
        }
      });
    }
  }

  // Event bindings
  container.querySelectorAll('[data-stab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      statsFilter.tab = btn.dataset.stab;
      renderStatsView(container, ctx);
    });
  });

  container.querySelectorAll('[data-smetric]').forEach((btn) => {
    btn.addEventListener('click', () => {
      statsFilter.strengthMetric = btn.dataset.smetric;
      renderStatsView(container, ctx);
    });
  });

  container.querySelectorAll('[data-rmetric]').forEach((btn) => {
    btn.addEventListener('click', () => {
      statsFilter.runMetric = btn.dataset.rmetric;
      renderStatsView(container, ctx);
    });
  });

  container.querySelector('#statExerciseSelect')?.addEventListener('change', (e) => {
    statsFilter.exerciseId = e.target.value;
    renderStatsView(container, ctx);
  });

  container.querySelector('#statCardioTypeSelect')?.addEventListener('change', (e) => {
    statsFilter.cardioType = e.target.value;
    renderStatsView(container, ctx);
  });

  container.querySelector('#statRirSelect')?.addEventListener('change', (e) => {
    statsFilter.rir = e.target.value;
    renderStatsView(container, ctx);
  });

  container.querySelector('#statRpeSelect')?.addEventListener('change', (e) => {
    statsFilter.rpe = e.target.value;
    renderStatsView(container, ctx);
  });

  container.querySelector('#statFeelingSelect')?.addEventListener('change', (e) => {
    statsFilter.feelingTag = e.target.value;
    renderStatsView(container, ctx);
  });
}
