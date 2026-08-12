// Catálogo de testeos físicos.
// lowerIsBetter: true  -> un valor menor es mejor marca (tiempos)
// format: 'time'       -> se ingresa y muestra como mm:ss.d
// format: 'number'     -> valor numérico simple

export const TEST_TYPES = [
  {
    id: 'bronco',
    name: 'Bronco Test',
    unit: 'mm:ss',
    format: 'time',
    lowerIsBetter: true,
    description: '5 series de 20-40-60 m ida y vuelta, sin pausa (1200 m en total).',
  },
  {
    id: 'sprint10',
    name: 'Sprint 10 m',
    unit: 's',
    format: 'number',
    step: '0.01',
    lowerIsBetter: true,
    description: 'Aceleración desde parado.',
  },
  {
    id: 'sprint40',
    name: 'Sprint 40 m',
    unit: 's',
    format: 'number',
    step: '0.01',
    lowerIsBetter: true,
    description: 'Velocidad máxima.',
  },
  {
    id: 'agility505',
    name: 'Test 5-0-5',
    unit: 's',
    format: 'number',
    step: '0.01',
    lowerIsBetter: true,
    description: 'Capacidad de frenar y cambiar de dirección 180°.',
  },
  {
    id: 'yoyo',
    name: 'Yo-Yo IR1',
    unit: 'm',
    format: 'number',
    step: '40',
    lowerIsBetter: false,
    description: 'Metros totales completados.',
  },
  {
    id: 'beep',
    name: 'Test de Course Navette',
    unit: 'nivel',
    format: 'number',
    step: '0.1',
    lowerIsBetter: false,
    description: 'Nivel alcanzado (ej: 11.5).',
  },
  {
    id: 'verticalJump',
    name: 'Salto vertical',
    unit: 'cm',
    format: 'number',
    step: '0.5',
    lowerIsBetter: false,
    description: 'Potencia de tren inferior (CMJ).',
  },
  {
    id: 'squat1rm',
    name: 'Sentadilla 1RM',
    unit: 'kg',
    format: 'number',
    step: '2.5',
    lowerIsBetter: false,
    description: 'Máximo a una repetición (o estimado).',
  },
  {
    id: 'bench1rm',
    name: 'Press de banca 1RM',
    unit: 'kg',
    format: 'number',
    step: '2.5',
    lowerIsBetter: false,
    description: 'Máximo a una repetición (o estimado).',
  },
  {
    id: 'chinups',
    name: 'Dominadas',
    unit: 'reps',
    format: 'number',
    step: '1',
    lowerIsBetter: false,
    description: 'Repeticiones máximas estrictas.',
  },
  {
    id: 'weight',
    name: 'Peso corporal',
    unit: 'kg',
    format: 'number',
    step: '0.1',
    lowerIsBetter: false,
    neutral: true,
    description: 'Seguimiento de composición corporal.',
  },
];

export function getTestType(id) {
  return TEST_TYPES.find((t) => t.id === id) ?? null;
}

/**
 * Convierte "4:32", "4:32.5" o "272.5" a segundos.
 * Devuelve null si no se puede interpretar.
 */
export function parseTime(input) {
  const raw = String(input).trim();
  if (!raw) return null;

  if (raw.includes(':')) {
    const [minPart, secPart = '0'] = raw.split(':');
    const minutes = Number(minPart);
    const seconds = Number(secPart.replace(',', '.'));
    if (!Number.isFinite(minutes) || !Number.isFinite(seconds)) return null;
    if (seconds >= 60 || seconds < 0 || minutes < 0) return null;
    return minutes * 60 + seconds;
  }

  const seconds = Number(raw.replace(',', '.'));
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

export function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds - minutes * 60;
  const secondsText = seconds.toFixed(1).padStart(4, '0');
  return `${minutes}:${secondsText}`;
}

/** Formatea el valor de un test según su tipo, sin la unidad. */
export function formatValue(testType, value) {
  if (!Number.isFinite(value)) return '—';
  if (testType?.format === 'time') return formatTime(value);
  return String(Number(value.toFixed(2)));
}

/** Formatea el valor incluyendo la unidad, listo para mostrar. */
export function formatWithUnit(testType, value) {
  const text = formatValue(testType, value);
  if (text === '—') return text;
  return testType?.format === 'time' ? text : `${text} ${testType.unit}`;
}

/**
 * Devuelve la mejor marca de una lista de resultados del mismo test.
 * Para tests neutros (peso corporal) no existe "mejor marca".
 */
export function bestResult(testType, results) {
  if (!results.length || testType?.neutral) return null;
  return results.reduce((best, current) =>
    testType.lowerIsBetter
      ? current.value < best.value ? current : best
      : current.value > best.value ? current : best
  );
}
