/* Catalogue d'exercices pré-rempli et constantes partagées (V1.1).
 * - 16 groupes musculaires pour la page "Ma semaine"
 * - Max 1 muscle principal + 0 ou 1 muscle secondaire par exercice
 * - Activités Cardio (Course, Vélo, Rameur, Escalier, Corde à sauter)
 */

export const MUSCLE_GROUPS = [
  { id: 'mollet', label: 'Mollets' },
  { id: 'adducteur', label: 'Adducteurs' },
  { id: 'abducteur', label: 'Abducteurs' },
  { id: 'quadri', label: 'Quadriceps' },
  { id: 'ischio', label: 'Ischio-jambiers' },
  { id: 'fessier', label: 'Fessiers' },
  { id: 'lombaire', label: 'Lombaires' },
  { id: 'grand_dorsal', label: 'Grand dorsal' },
  { id: 'trapeze', label: 'Trapèzes' },
  { id: 'abdo', label: 'Abdos' },
  { id: 'pec', label: 'Pectoraux' },
  { id: 'epaules', label: 'Épaules' },
  { id: 'biceps', label: 'Biceps' },
  { id: 'triceps', label: 'Triceps' },
  { id: 'flechisseurs', label: 'Fléchisseurs (avant-bras)' },
  { id: 'cou', label: 'Cou' }
];

// Mapping des anciens IDs V1 vers les IDs V1.1 pour compatibilité totale
export const LEGACY_MUSCLE_MAP = {
  pectoraux: 'pec',
  dos: 'grand_dorsal',
  epaules: 'epaules',
  biceps: 'biceps',
  triceps: 'triceps',
  quadriceps: 'quadri',
  ischios: 'ischio',
  fessiers: 'fessier',
  mollets: 'mollet',
  abdos: 'abdo'
};

export const CARDIO_TYPES = [
  { id: 'run', label: 'Course', supportsSpeed: true, baseMet: 9.8 },
  { id: 'bike', label: 'Vélo', supportsSpeed: true, baseMet: 7.5 },
  { id: 'rower', label: 'Rameur', supportsSpeed: true, baseMet: 8.5 },
  { id: 'stairs', label: 'Escalier', supportsSpeed: false, baseMet: 8.8 },
  { id: 'jumprope', label: 'Corde à sauter', supportsSpeed: false, baseMet: 11.0 }
];

export const DEFAULT_FEELING_TAGS = [
  { id: 'forme', label: 'En forme' },
  { id: 'congestion', label: 'Congestion' },
  { id: 'fluide', label: 'Fluide' },
  { id: 'dur', label: 'Dur' },
  { id: 'fatigue', label: 'Fatigué' },
  { id: 'douleur', label: 'Gêne / Douleur' }
];

export const RIR_OPTIONS = [
  { value: 0, label: '0' },
  { value: 1, label: '1' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 4, label: '4+' }
];

export const RPE_OPTIONS = [
  { value: 4, label: '4' },
  { value: 5, label: '5' },
  { value: 6, label: '6' },
  { value: 7, label: '7' },
  { value: 8, label: '8' },
  { value: 9, label: '9' },
  { value: 10, label: '10' }
];

export const DEFAULT_EXERCISES = [
  // Pectoraux
  {
    id: 'ex-bench',
    name: 'Développé couché barre',
    category: 'strength',
    defaultRestSec: 150,
    primaryMuscle: 'pec',
    secondaryMuscle: 'triceps'
  },
  {
    id: 'ex-incline-db',
    name: 'Développé incliné haltères',
    category: 'strength',
    defaultRestSec: 120,
    primaryMuscle: 'pec',
    secondaryMuscle: 'epaules'
  },
  {
    id: 'ex-dips',
    name: 'Dips',
    category: 'strength',
    defaultRestSec: 120,
    primaryMuscle: 'pec',
    secondaryMuscle: 'triceps'
  },
  {
    id: 'ex-fly',
    name: 'Écartés poulie / haltères',
    category: 'strength',
    defaultRestSec: 75,
    primaryMuscle: 'pec',
    secondaryMuscle: ''
  },

  // Dos / Trapèzes / Lombaires
  {
    id: 'ex-pullup',
    name: 'Tractions',
    category: 'strength',
    defaultRestSec: 120,
    primaryMuscle: 'grand_dorsal',
    secondaryMuscle: 'biceps'
  },
  {
    id: 'ex-row-bar',
    name: 'Rowing barre',
    category: 'strength',
    defaultRestSec: 120,
    primaryMuscle: 'grand_dorsal',
    secondaryMuscle: 'trapeze'
  },
  {
    id: 'ex-lat-pulldown',
    name: 'Tirage vertical poulie',
    category: 'strength',
    defaultRestSec: 90,
    primaryMuscle: 'grand_dorsal',
    secondaryMuscle: 'biceps'
  },
  {
    id: 'ex-seated-row',
    name: 'Tirage horizontal poulie',
    category: 'strength',
    defaultRestSec: 90,
    primaryMuscle: 'grand_dorsal',
    secondaryMuscle: 'biceps'
  },
  {
    id: 'ex-shrug',
    name: 'Shrugs haltères / barre',
    category: 'strength',
    defaultRestSec: 75,
    primaryMuscle: 'trapeze',
    secondaryMuscle: 'cou'
  },
  {
    id: 'ex-back-ext',
    name: 'Extensions lombaires',
    category: 'strength',
    defaultRestSec: 75,
    primaryMuscle: 'lombaire',
    secondaryMuscle: 'fessier'
  },

  // Jambes
  {
    id: 'ex-squat',
    name: 'Squat barre',
    category: 'strength',
    defaultRestSec: 180,
    primaryMuscle: 'quadri',
    secondaryMuscle: 'fessier'
  },
  {
    id: 'ex-deadlift',
    name: 'Soulevé de terre',
    category: 'strength',
    defaultRestSec: 180,
    primaryMuscle: 'ischio',
    secondaryMuscle: 'lombaire'
  },
  {
    id: 'ex-rdl',
    name: 'Soulevé de terre roumain',
    category: 'strength',
    defaultRestSec: 120,
    primaryMuscle: 'ischio',
    secondaryMuscle: 'fessier'
  },
  {
    id: 'ex-leg-press',
    name: 'Presse à cuisses',
    category: 'strength',
    defaultRestSec: 120,
    primaryMuscle: 'quadri',
    secondaryMuscle: 'fessier'
  },
  {
    id: 'ex-lunge',
    name: 'Fentes marchées / bulgares',
    category: 'strength',
    defaultRestSec: 90,
    primaryMuscle: 'quadri',
    secondaryMuscle: 'fessier'
  },
  {
    id: 'ex-leg-curl',
    name: 'Leg curl',
    category: 'strength',
    defaultRestSec: 75,
    primaryMuscle: 'ischio',
    secondaryMuscle: ''
  },
  {
    id: 'ex-adductor',
    name: 'Machine adducteurs',
    category: 'strength',
    defaultRestSec: 60,
    primaryMuscle: 'adducteur',
    secondaryMuscle: ''
  },
  {
    id: 'ex-abductor',
    name: 'Machine abducteurs',
    category: 'strength',
    defaultRestSec: 60,
    primaryMuscle: 'abducteur',
    secondaryMuscle: 'fessier'
  },
  {
    id: 'ex-calf',
    name: 'Mollets debout / assis',
    category: 'strength',
    defaultRestSec: 60,
    primaryMuscle: 'mollet',
    secondaryMuscle: ''
  },

  // Épaules & Bras
  {
    id: 'ex-ohp',
    name: 'Développé militaire',
    category: 'strength',
    defaultRestSec: 120,
    primaryMuscle: 'epaules',
    secondaryMuscle: 'triceps'
  },
  {
    id: 'ex-lat-raise',
    name: 'Élévations latérales',
    category: 'strength',
    defaultRestSec: 60,
    primaryMuscle: 'epaules',
    secondaryMuscle: 'trapeze'
  },
  {
    id: 'ex-biceps-curl',
    name: 'Curl biceps haltères / barre',
    category: 'strength',
    defaultRestSec: 75,
    primaryMuscle: 'biceps',
    secondaryMuscle: 'flechisseurs'
  },
  {
    id: 'ex-triceps-push',
    name: 'Extensions triceps poulie',
    category: 'strength',
    defaultRestSec: 75,
    primaryMuscle: 'triceps',
    secondaryMuscle: ''
  },
  {
    id: 'ex-wrist-curl',
    name: 'Curl poignets / avant-bras',
    category: 'strength',
    defaultRestSec: 60,
    primaryMuscle: 'flechisseurs',
    secondaryMuscle: ''
  },

  // Abdos & Cou
  {
    id: 'ex-plank',
    name: 'Crunch / Relevé de jambes',
    category: 'strength',
    defaultRestSec: 60,
    primaryMuscle: 'abdo',
    secondaryMuscle: ''
  },
  {
    id: 'ex-neck',
    name: 'Extensions / Flexions cou',
    category: 'strength',
    defaultRestSec: 60,
    primaryMuscle: 'cou',
    secondaryMuscle: ''
  },

  // Cardio (V1.1)
  {
    id: 'ex-run-easy',
    name: 'Course à pied',
    category: 'cardio',
    cardioType: 'run',
    defaultRestSec: 0,
    primaryMuscle: '',
    secondaryMuscle: ''
  },
  {
    id: 'ex-bike',
    name: 'Vélo',
    category: 'cardio',
    cardioType: 'bike',
    defaultRestSec: 0,
    primaryMuscle: '',
    secondaryMuscle: ''
  },
  {
    id: 'ex-rower',
    name: 'Rameur',
    category: 'cardio',
    cardioType: 'rower',
    defaultRestSec: 0,
    primaryMuscle: '',
    secondaryMuscle: ''
  },
  {
    id: 'ex-stairs',
    name: 'Escalier (StairMaster)',
    category: 'cardio',
    cardioType: 'stairs',
    defaultRestSec: 0,
    primaryMuscle: '',
    secondaryMuscle: ''
  },
  {
    id: 'ex-jumprope',
    name: 'Corde à sauter',
    category: 'cardio',
    cardioType: 'jumprope',
    defaultRestSec: 0,
    primaryMuscle: '',
    secondaryMuscle: ''
  }
];

export const DEFAULT_SETTINGS = {
  id: 'app',
  unit: 'kg',
  bodyWeightKg: null,
  soundEnabled: true,
  vibrationEnabled: true,
  autoStartTimer: true,
  backupReminderDays: 14,
  lastBackupAt: null,
  feelingTags: DEFAULT_FEELING_TAGS,
  hiddenMuscles: [],
  completedPlanItems: {},
  lastExerciseId: 'ex-bench',
  lastCardioType: 'run'
};
