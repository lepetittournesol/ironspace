/* Module pur de calculs métier : 1RM Epley, volume, allures, PR automatiques, filtres et séries graphiques. */

export function uid(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function todayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 10);
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}`;
}

export function formatFullDate(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function daysSince(isoTimestamp) {
  if (!isoTimestamp) return null;
  const ms = Date.now() - new Date(isoTimestamp).getTime();
  return Math.max(0, Math.floor(ms / 86400000));
}

export function round1(val) {
  return Math.round((Number(val) || 0) * 10) / 10;
}

/**
 * Formule d'Epley : 1RM estimé = charge * (1 + reps / 30)
 */
export function estimate1RM(weightKg, reps) {
  const w = Number(weightKg);
  const r = Number(reps);
  if (!w || w <= 0 || !r || r <= 0) return 0;
  if (r === 1) return round1(w);
  return round1(w * (1 + r / 30));
}

export function setVolume(weightKg, reps) {
  const w = Number(weightKg) || 0;
  const r = Number(reps) || 0;
  return round1(w * r);
}

export function formatRestTime(totalSec) {
  const s = Math.max(0, Math.round(Number(totalSec) || 0));
  const min = Math.floor(s / 60);
  const sec = s % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

export function formatDuration(totalSec) {
  const s = Math.max(0, Math.round(Number(totalSec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  }
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

/**
 * Parse "42:30", "1:05:12", ou "45" (minutes si nombre seul) en secondes.
 */
export function parseDurationInput(raw) {
  const str = String(raw || '').trim();
  if (!str) return 0;

  if (str.includes(':')) {
    const parts = str.split(':').map((p) => Number(p.trim()));
    if (parts.some((n) => Number.isNaN(n) || n < 0)) return 0;
    if (parts.length === 2) return Math.round(parts[0] * 60 + parts[1]);
    if (parts.length === 3) return Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]);
    return 0;
  }

  const num = Number(str.replace(',', '.'));
  if (Number.isNaN(num) || num <= 0) return 0;
  return Math.round(num * 60);
}

export function calcPaceSecPerKm(distanceKm, durationSec) {
  const d = Number(distanceKm);
  const s = Number(durationSec);
  if (!d || d <= 0 || !s || s <= 0) return 0;
  return Math.round(s / d);
}

export function formatPace(secPerKm) {
  const s = Math.round(Number(secPerKm) || 0);
  if (s <= 0) return '—';
  const min = Math.floor(s / 60);
  const sec = s % 60;
  return `${min}:${sec.toString().padStart(2, '0')} /km`;
}

/**
 * Calcule les PR automatiques de musculation par exercice depuis l'historique.
 */
export function computeStrengthPRs(sets, exercises) {
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const byEx = new Map();

  for (const s of sets) {
    if (!s.exerciseId) continue;
    const w = Number(s.weightKg) || 0;
    const r = Number(s.reps) || 0;
    if (w <= 0 && r <= 0) continue;

    if (!byEx.has(s.exerciseId)) {
      byEx.set(s.exerciseId, {
        exerciseId: s.exerciseId,
        exerciseName: exMap.get(s.exerciseId)?.name || 'Exercice supprimé',
        maxWeight: null,
        best1RM: null,
        maxSetVolume: null,
        maxReps: null,
        totalSets: 0
      });
    }

    const entry = byEx.get(s.exerciseId);
    entry.totalSets += 1;

    const e1rm = estimate1RM(w, r);
    const vol = setVolume(w, r);

    if (!entry.maxWeight || w > entry.maxWeight.value || (w === entry.maxWeight.value && r > entry.maxWeight.reps)) {
      entry.maxWeight = { value: w, reps: r, date: s.date, setId: s.id };
    }
    if (!entry.best1RM || e1rm > entry.best1RM.value) {
      entry.best1RM = { value: e1rm, weightKg: w, reps: r, date: s.date, setId: s.id };
    }
    if (!entry.maxSetVolume || vol > entry.maxSetVolume.value) {
      entry.maxSetVolume = { value: vol, weightKg: w, reps: r, date: s.date, setId: s.id };
    }
    if (!entry.maxReps || r > entry.maxReps.value) {
      entry.maxReps = { value: r, weightKg: w, date: s.date, setId: s.id };
    }
  }

  return Array.from(byEx.values()).sort((a, b) => a.exerciseName.localeCompare(b.exerciseName, 'fr'));
}

/**
 * Calcule les PR automatiques de course à pied.
 */
export function computeRunPRs(runs) {
  if (!runs || runs.length === 0) return null;

  let longestDistance = null;
  let longestDuration = null;
  let fastestPace = null;
  let fastestPaceAny = null;
  let totalKm = 0;

  for (const run of runs) {
    const d = Number(run.distanceKm) || 0;
    const dur = Number(run.durationSec) || 0;
    const pace = run.paceSecPerKm || calcPaceSecPerKm(d, dur);
    totalKm += d;

    if (d > 0 && (!longestDistance || d > longestDistance.value)) {
      longestDistance = { value: round1(d), date: run.date, durationSec: dur, paceSecPerKm: pace };
    }
    if (dur > 0 && (!longestDuration || dur > longestDuration.value)) {
      longestDuration = { value: dur, date: run.date, distanceKm: d };
    }
    if (pace > 0 && (!fastestPaceAny || pace < fastestPaceAny.value)) {
      fastestPaceAny = { value: pace, date: run.date, distanceKm: d };
    }
    if (d >= 1 && pace > 0 && (!fastestPace || pace < fastestPace.value)) {
      fastestPace = { value: pace, date: run.date, distanceKm: d };
    }
  }

  return {
    totalRuns: runs.length,
    totalKm: round1(totalKm),
    longestDistance,
    longestDuration,
    fastestPace: fastestPace || fastestPaceAny
  };
}

export function filterSets(sets, { exerciseId = '', rir = '', feelingTag = '' } = {}) {
  return sets.filter((s) => {
    if (exerciseId && s.exerciseId !== exerciseId) return false;
    if (rir !== '') {
      const target = Number(rir);
      if (target >= 4) {
        if ((Number(s.rir) ?? -1) < 4) return false;
      } else if (Number(s.rir) !== target) {
        return false;
      }
    }
    if (feelingTag && !(Array.isArray(s.feelingTags) && s.feelingTags.includes(feelingTag))) {
      return false;
    }
    return true;
  });
}

export function filterRuns(runs, { rpe = '', feelingTag = '', cardioType = '' } = {}) {
  return runs.filter((r) => {
    const rType = r.cardioType || 'run';
    if (cardioType && rType !== cardioType) return false;
    if (rpe !== '' && Number(r.rpe) !== Number(rpe)) return false;
    if (feelingTag && !(Array.isArray(r.feelingTags) && r.feelingTags.includes(feelingTag))) {
      return false;
    }
    return true;
  });
}

/**
 * Agrège les séries filtrées par date pour les graphiques Chart.js.
 * metric: 'maxWeight' | 'est1RM' | 'volume'
 */
export function aggregateStrengthSeries(sets, metric = 'est1RM') {
  const byDate = new Map();

  for (const s of sets) {
    const key = s.date || todayISO();
    if (!byDate.has(key)) {
      byDate.set(key, { date: key, maxWeight: 0, est1RM: 0, volume: 0, setsCount: 0 });
    }
    const bucket = byDate.get(key);
    const w = Number(s.weightKg) || 0;
    const r = Number(s.reps) || 0;
    bucket.maxWeight = Math.max(bucket.maxWeight, w);
    bucket.est1RM = Math.max(bucket.est1RM, estimate1RM(w, r));
    bucket.volume = round1(bucket.volume + setVolume(w, r));
    bucket.setsCount += 1;
  }

  const ordered = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  return {
    labels: ordered.map((d) => formatShortDate(d.date)),
    dates: ordered.map((d) => d.date),
    values: ordered.map((d) => d[metric]),
    raw: ordered
  };
}

/**
 * Agrège les séances cardio filtrées par date pour les graphiques Chart.js.
 * metric: 'pace' | 'distance' | 'duration' | 'calories'
 */
export function aggregateRunSeries(runs, metric = 'pace') {
  const ordered = [...runs].sort((a, b) => {
    const dateCmp = (a.date || '').localeCompare(b.date || '');
    if (dateCmp !== 0) return dateCmp;
    return (a.completedAt || '').localeCompare(b.completedAt || '');
  });

  return {
    labels: ordered.map((r) => formatShortDate(r.date)),
    dates: ordered.map((r) => r.date),
    values: ordered.map((r) => {
      if (metric === 'distance') return r.distanceKm > 0 ? round1(r.distanceKm) : null;
      if (metric === 'duration') return round1((Number(r.durationSec) || 0) / 60);
      if (metric === 'calories') return r.caloriesEst > 0 ? Math.round(r.caloriesEst) : null;
      // Allure en minutes décimales (ex: 5.25 => 5:15/km)
      const pace = r.paceSecPerKm || calcPaceSecPerKm(r.distanceKm, r.durationSec);
      return pace > 0 ? Math.round((pace / 60) * 100) / 100 : null;
    }),
    raw: ordered
  };
}

/**
 * Coefficient RIR V1.1 :
 * RIR 0–2 => 1.0 | RIR 3 => 0.8 | RIR 4+ => 0.5
 */
export function getRirCoefficient(rir) {
  const r = Number(rir);
  if (Number.isNaN(r) || r <= 2) return 1.0;
  if (r === 3) return 0.8;
  return 0.5;
}

/**
 * Normalise les muscles d'un exercice (compatible V1 primaryMuscles[] et V1.1 primaryMuscle/secondaryMuscle).
 */
export function getExerciseMuscles(ex, legacyMap = {}) {
  if (!ex) return { primary: '', secondary: '' };
  const mapId = (id) => (id ? (legacyMap[id] || id) : '');
  const primary = mapId(ex.primaryMuscle || (Array.isArray(ex.primaryMuscles) ? ex.primaryMuscles[0] : ''));
  const secondary = mapId(ex.secondaryMuscle || (Array.isArray(ex.secondaryMuscles) ? ex.secondaryMuscles[0] : ''));
  return {
    primary: primary === 'cardio' ? '' : primary,
    secondary: secondary === 'cardio' || secondary === primary ? '' : secondary
  };
}

/**
 * Calcule la fatigue / stimulation par muscle sur les N derniers jours (7 par défaut).
 * Règle V1.1 :
 *   - 1 série pour le muscle principal = 1.0 × coef RIR
 *   - 1 série pour le muscle secondaire = 0.5 × coef RIR
 */
export function getWeeklyMuscleCoverage(sets, exercises, muscleGroups, days = 7, legacyMap = {}) {
  const cutoff = Date.now() - days * 86400000;
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const stats = new Map(muscleGroups.map((m) => [m.id, {
    score: 0,
    primarySets: 0,
    secondarySets: 0,
    totalReps: 0,
    lastDate: null
  }]));

  for (const s of sets) {
    const t = new Date(s.completedAt || s.date).getTime();
    if (Number.isNaN(t) || t < cutoff) continue;
    const ex = exMap.get(s.exerciseId);
    if (!ex) continue;

    const { primary, secondary } = getExerciseMuscles(ex, legacyMap);
    const coef = getRirCoefficient(s.rir);
    const reps = Number(s.reps) || 0;

    if (primary && stats.has(primary)) {
      const bucket = stats.get(primary);
      bucket.score += 1.0 * coef;
      bucket.primarySets += 1;
      bucket.totalReps += reps;
      if (!bucket.lastDate || (s.date || '') > bucket.lastDate) bucket.lastDate = s.date || null;
    }
    if (secondary && stats.has(secondary)) {
      const bucket = stats.get(secondary);
      bucket.score += 0.5 * coef;
      bucket.secondarySets += 1;
      bucket.totalReps += reps;
      if (!bucket.lastDate || (s.date || '') > bucket.lastDate) bucket.lastDate = s.date || null;
    }
  }

  return muscleGroups.map((m) => {
    const b = stats.get(m.id);
    const effectiveSets = round1(b.score);
    let status = 'unused';
    if (effectiveSets > 12) status = 'high';
    else if (effectiveSets >= 4.5) status = 'optimal';
    else if (effectiveSets > 0) status = 'light';

    return {
      ...m,
      effectiveSets,
      primarySets: b.primarySets,
      secondarySets: b.secondarySets,
      totalReps: b.totalReps,
      lastDate: b.lastDate,
      status
    };
  });
}

/**
 * Calcule les MET estimés d'un effort cardio selon l'activité, la vitesse (km/h) ou le RPE.
 */
export function estimateCardioMet(cardioType = 'run', speedKmh = 0, rpe = 7) {
  const s = Number(speedKmh) || 0;
  const intensityFactor = 0.75 + ((Number(rpe) || 7) - 4) * 0.08;

  if (cardioType === 'run') {
    if (s > 0) return Math.max(4.5, Math.min(20, round1(s * 0.98)));
    return round1(9.5 * intensityFactor);
  }
  if (cardioType === 'bike') {
    if (s > 0) return Math.max(3.5, Math.min(16, round1(s * 0.34)));
    return round1(7.5 * intensityFactor);
  }
  if (cardioType === 'rower') {
    if (s > 0) return Math.max(4.0, Math.min(16, round1(s * 0.75)));
    return round1(8.5 * intensityFactor);
  }
  if (cardioType === 'stairs') {
    return round1(8.8 * intensityFactor);
  }
  if (cardioType === 'jumprope') {
    return round1(11.0 * intensityFactor);
  }
  return round1(8.0 * intensityFactor);
}

/**
 * Calories ≈ MET × poids_kg × durée_heures
 */
export function estimateCalories(met, bodyWeightKg, durationSec) {
  const w = Number(bodyWeightKg);
  const d = Number(durationSec);
  const m = Number(met);
  if (!w || w <= 0 || !d || d <= 0 || !m || m <= 0) return null;
  return Math.round(m * w * (d / 3600));
}

/**
 * Calcule le total d'une séance cardio composée de blocs/périodes.
 * Chaque bloc : { durationMin, inputMode: 'speed'|'distance', speedKmh, distanceKm }
 */
export function computeCardioBlocksTotals(blocks = [], cardioType = 'run', rpe = 7, bodyWeightKg = null) {
  let totalDurationSec = 0;
  let totalDistanceKm = 0;
  let totalCalories = 0;
  let hasCalories = false;

  const normalizedBlocks = blocks.map((b) => {
    const durMin = Math.max(0, Number(String(b.durationMin ?? '').replace(',', '.')) || 0);
    const durSec = Math.round(durMin * 60);
    const mode = b.inputMode === 'distance' ? 'distance' : 'speed';
    let speedKmh = Math.max(0, Number(String(b.speedKmh ?? '').replace(',', '.')) || 0);
    let distanceKm = Math.max(0, Number(String(b.distanceKm ?? '').replace(',', '.')) || 0);

    if (mode === 'speed' && durMin > 0 && speedKmh > 0) {
      distanceKm = Math.round(speedKmh * (durMin / 60) * 100) / 100;
    } else if (mode === 'distance' && durMin > 0 && distanceKm > 0) {
      speedKmh = Math.round((distanceKm / (durMin / 60)) * 10) / 10;
    }

    const met = estimateCardioMet(cardioType, speedKmh, rpe);
    const calories = estimateCalories(met, bodyWeightKg, durSec);
    if (calories !== null) {
      hasCalories = true;
      totalCalories += calories;
    }

    totalDurationSec += durSec;
    totalDistanceKm += distanceKm;

    return {
      durationMin: durMin,
      durationSec: durSec,
      inputMode: mode,
      speedKmh: round1(speedKmh),
      distanceKm: Math.round(distanceKm * 100) / 100,
      calories
    };
  });

  const avgSpeedKmh = totalDurationSec > 0 && totalDistanceKm > 0
    ? round1(totalDistanceKm / (totalDurationSec / 3600))
    : 0;
  const paceSecPerKm = calcPaceSecPerKm(totalDistanceKm, totalDurationSec);

  return {
    blocks: normalizedBlocks,
    totalDurationSec,
    totalDistanceKm: Math.round(totalDistanceKm * 100) / 100,
    avgSpeedKmh,
    paceSecPerKm,
    calories: hasCalories ? totalCalories : null
  };
}

const WEEKDAY_NAMES = [
  { key: '0', label: 'Lundi', short: 'Lun' },
  { key: '1', label: 'Mardi', short: 'Mar' },
  { key: '2', label: 'Mercredi', short: 'Mer' },
  { key: '3', label: 'Jeudi', short: 'Jeu' },
  { key: '4', label: 'Vendredi', short: 'Ven' },
  { key: '5', label: 'Samedi', short: 'Sam' },
  { key: '6', label: 'Dimanche', short: 'Dim' }
];

export function addDaysISO(isoDate, deltaDays) {
  const [y, m, d] = String(isoDate || todayISO()).slice(0, 10).split('-').map(Number);
  const utc = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  utc.setUTCDate(utc.getUTCDate() + deltaDays);
  return utc.toISOString().slice(0, 10);
}

/**
 * Retourne le lundi (YYYY-MM-DD) de la semaine contenant isoDate.
 */
export function getMondayISO(isoDate = todayISO()) {
  const [y, m, d] = String(isoDate || todayISO()).slice(0, 10).split('-').map(Number);
  const utc = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const day = utc.getUTCDay(); // 0 = Dim, 1 = Lun, ..., 6 = Sam
  const diffToMonday = day === 0 ? -6 : 1 - day;
  utc.setUTCDate(utc.getUTCDate() + diffToMonday);
  return utc.toISOString().slice(0, 10);
}

export function getWeekDays(mondayISO) {
  return WEEKDAY_NAMES.map((w, idx) => ({
    ...w,
    dayIndex: idx,
    dateISO: addDaysISO(mondayISO, idx)
  }));
}

export function createEmptyWeekDays() {
  const days = {};
  for (const w of WEEKDAY_NAMES) {
    days[w.key] = { morning: [], afternoon: [] };
  }
  return days;
}
