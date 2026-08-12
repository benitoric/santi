// Capa de datos: todo vive en localStorage, en el dispositivo del jugador.
// No sale nada a ningún servidor.

const STORAGE_KEY = 'santi-rugby-v1';
const SCHEMA_VERSION = 1;

export const POSITIONS = [
  { value: '1', label: '1 · Pilar izquierdo', group: 'forward' },
  { value: '2', label: '2 · Hooker', group: 'forward' },
  { value: '3', label: '3 · Pilar derecho', group: 'forward' },
  { value: '4', label: '4 · Segunda línea', group: 'forward' },
  { value: '5', label: '5 · Segunda línea', group: 'forward' },
  { value: '6', label: '6 · Ala', group: 'forward' },
  { value: '7', label: '7 · Ala', group: 'forward' },
  { value: '8', label: '8 · Octavo', group: 'forward' },
  { value: '9', label: '9 · Medio scrum', group: 'half' },
  { value: '10', label: '10 · Apertura', group: 'half' },
  { value: '11', label: '11 · Wing', group: 'back' },
  { value: '12', label: '12 · Primer centro', group: 'back' },
  { value: '13', label: '13 · Segundo centro', group: 'back' },
  { value: '14', label: '14 · Wing', group: 'back' },
  { value: '15', label: '15 · Fullback', group: 'back' },
];

export function positionLabel(value) {
  return POSITIONS.find((p) => p.value === value)?.label ?? value ?? '—';
}

const EMPTY_STATE = {
  version: SCHEMA_VERSION,
  profile: { name: 'Santiago', club: 'Tucumán Lawn Tennis Club', category: 'M15' },
  matches: [],
  tests: [],
};

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(EMPTY_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(EMPTY_STATE),
      ...parsed,
      matches: Array.isArray(parsed.matches) ? parsed.matches : [],
      tests: Array.isArray(parsed.tests) ? parsed.tests : [],
    };
  } catch (error) {
    console.error('No se pudieron leer los datos guardados', error);
    return structuredClone(EMPTY_STATE);
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error('No se pudieron guardar los datos', error);
    return false;
  }
}

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const byDateDesc = (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
const byDateAsc = (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id);

// --- Perfil ---------------------------------------------------------------

export function getProfile() {
  return { ...state.profile };
}

export function saveProfile(profile) {
  state.profile = { ...state.profile, ...profile };
  persist();
}

// --- Partidos -------------------------------------------------------------

export function getMatches() {
  return [...state.matches].sort(byDateDesc);
}

export function getMatch(id) {
  return state.matches.find((m) => m.id === id) ?? null;
}

export function saveMatch(match) {
  if (match.id) {
    const index = state.matches.findIndex((m) => m.id === match.id);
    if (index !== -1) state.matches[index] = { ...state.matches[index], ...match };
  } else {
    state.matches.push({ ...match, id: newId(), createdAt: new Date().toISOString() });
  }
  persist();
}

export function deleteMatch(id) {
  state.matches = state.matches.filter((m) => m.id !== id);
  persist();
}

// --- Testeos --------------------------------------------------------------

export function getTests() {
  return [...state.tests].sort(byDateDesc);
}

export function getTestsByType(typeId) {
  return state.tests.filter((t) => t.typeId === typeId).sort(byDateAsc);
}

export function saveTest(test) {
  if (test.id) {
    const index = state.tests.findIndex((t) => t.id === test.id);
    if (index !== -1) state.tests[index] = { ...state.tests[index], ...test };
  } else {
    state.tests.push({ ...test, id: newId(), createdAt: new Date().toISOString() });
  }
  persist();
}

export function deleteTest(id) {
  state.tests = state.tests.filter((t) => t.id !== id);
  persist();
}

// --- Métricas derivadas ---------------------------------------------------

const num = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);

/** Puntos anotados por el jugador en un partido. */
export function matchPoints(match) {
  return num(match.tries) * 5 + num(match.conversions) * 2 + num(match.penaltyGoals) * 3;
}

/** Porcentaje de tackles completados, o null si no hubo tackles cargados. */
export function tackleSuccess(made, missed) {
  const attempts = num(made) + num(missed);
  return attempts === 0 ? null : (num(made) / attempts) * 100;
}

/**
 * Agrega los totales y promedios de una lista de partidos.
 * Los promedios ignoran partidos donde el dato no fue cargado.
 */
export function aggregateMatches(matches) {
  const totals = {
    matches: matches.length,
    minutes: 0,
    tackles: 0,
    tacklesMissed: 0,
    carries: 0,
    metres: 0,
    lineBreaks: 0,
    defendersBeaten: 0,
    turnoversWon: 0,
    handlingErrors: 0,
    penaltiesConceded: 0,
    tries: 0,
    points: 0,
  };

  let ratingSum = 0;
  let ratingCount = 0;

  for (const match of matches) {
    totals.minutes += num(match.minutes);
    totals.tackles += num(match.tackles);
    totals.tacklesMissed += num(match.tacklesMissed);
    totals.carries += num(match.carries);
    totals.metres += num(match.metres);
    totals.lineBreaks += num(match.lineBreaks);
    totals.defendersBeaten += num(match.defendersBeaten);
    totals.turnoversWon += num(match.turnoversWon);
    totals.handlingErrors += num(match.handlingErrors);
    totals.penaltiesConceded += num(match.penaltiesConceded);
    totals.tries += num(match.tries);
    totals.points += matchPoints(match);

    if (Number.isFinite(Number(match.rating)) && Number(match.rating) > 0) {
      ratingSum += Number(match.rating);
      ratingCount += 1;
    }
  }

  return {
    ...totals,
    tackleSuccess: tackleSuccess(totals.tackles, totals.tacklesMissed),
    metresPerCarry: totals.carries ? totals.metres / totals.carries : null,
    avgRating: ratingCount ? ratingSum / ratingCount : null,
    avgMinutes: matches.length ? totals.minutes / matches.length : null,
  };
}

// --- Copia de seguridad ---------------------------------------------------

export function exportData() {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);
}

/**
 * Reemplaza todos los datos con los de un archivo exportado.
 * Lanza un error si el archivo no tiene el formato esperado.
 */
export function importData(json) {
  const parsed = JSON.parse(json);
  if (!Array.isArray(parsed.matches) || !Array.isArray(parsed.tests)) {
    throw new Error('El archivo no tiene el formato esperado.');
  }
  state = {
    ...structuredClone(EMPTY_STATE),
    ...parsed,
    version: SCHEMA_VERSION,
  };
  persist();
}

export function clearAll() {
  state = structuredClone(EMPTY_STATE);
  persist();
}
