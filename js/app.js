import * as store from './store.js';
import { POSITIONS, positionLabel } from './store.js';
import { TEST_TYPES, getTestType, parseTime, formatValue, formatWithUnit, bestResult } from './tests.js';
import { lineChart, barList } from './charts.js';

const viewEl = document.getElementById('view');
const dialogEl = document.getElementById('dialog');
const dialogFormEl = document.getElementById('dialog-form');
const toastEl = document.getElementById('toast');

let currentView = 'resumen';

// --- Utilidades ------------------------------------------------------------

const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const today = () => new Date().toISOString().slice(0, 10);

/** "2026-03-14" -> "14/03/2026" sin depender de la zona horaria. */
function formatDate(iso) {
  const [year, month, day] = String(iso).split('-');
  return year ? `${day}/${month}/${year}` : iso;
}

/** "2026-03-14" -> "14/03" para las etiquetas de los gráficos. */
function shortDate(iso) {
  const [, month, day] = String(iso).split('-');
  return month ? `${day}/${month}` : iso;
}

const oneDecimal = (value) => (value === null || value === undefined ? '—' : value.toFixed(1));

let toastTimer;
function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2600);
}

function statCard(label, value, hint = '') {
  return `<div class="stat">
    <span class="stat__value">${esc(value)}</span>
    <span class="stat__label">${esc(label)}</span>
    ${hint ? `<span class="stat__hint">${esc(hint)}</span>` : ''}
  </div>`;
}

function emptyState(message, actionLabel, action) {
  return `<div class="empty">
    <p>${esc(message)}</p>
    ${actionLabel ? `<button class="btn btn--primary" data-action="${esc(action)}">${esc(actionLabel)}</button>` : ''}
  </div>`;
}

// --- Vista: Resumen --------------------------------------------------------

function renderResumen() {
  const matches = store.getMatches();
  const totals = store.aggregateMatches(matches);

  const testsWithHistory = TEST_TYPES.map((type) => ({
    type,
    results: store.getTestsByType(type.id),
  })).filter((entry) => entry.results.length > 0);

  const seasonCards = matches.length
    ? `<div class="stat-grid">
        ${statCard('Partidos', totals.matches)}
        ${statCard('Minutos', totals.minutes)}
        ${statCard('% Tackle', totals.tackleSuccess === null ? '—' : `${Math.round(totals.tackleSuccess)}%`, `${totals.tackles}/${totals.tackles + totals.tacklesMissed}`)}
        ${statCard('Metros', totals.metres, totals.metresPerCarry ? `${oneDecimal(totals.metresPerCarry)} por carrera` : '')}
        ${statCard('Quiebres', totals.lineBreaks)}
        ${statCard('Tries', totals.tries, `${totals.points} puntos`)}
        ${statCard('Turnovers', totals.turnoversWon)}
        ${statCard('Nota media', oneDecimal(totals.avgRating))}
      </div>`
    : emptyState('Todavía no cargaste ningún partido.', 'Cargar mi primer partido', 'new-match');

  const ratingPoints = [...matches]
    .reverse()
    .filter((m) => Number(m.rating) > 0)
    .map((m) => ({ label: shortDate(m.date), value: Number(m.rating) }));

  const ratingChart = ratingPoints.length
    ? `<section class="card">
        <h2>Cómo me fui sintiendo</h2>
        <p class="card__sub">Tu autoevaluación partido a partido (1 a 10).</p>
        ${lineChart(ratingPoints, { formatter: (n) => n.toFixed(1) })}
      </section>`
    : '';

  const testsSummary = testsWithHistory.length
    ? `<section class="card">
        <h2>Mejores marcas</h2>
        <ul class="record-list">
          ${testsWithHistory
            .map(({ type, results }) => {
              const best = bestResult(type, results);
              const last = results.at(-1);
              const isPb = best && last.id === best.id && results.length > 1;
              return `<li class="record">
                <div class="record__main">
                  <span class="record__name">${esc(type.name)}</span>
                  <span class="record__meta">${results.length} registro${results.length === 1 ? '' : 's'} · último ${esc(formatDate(last.date))}</span>
                </div>
                <div class="record__values">
                  <span class="record__value">${esc(formatWithUnit(type, last.value))}</span>
                  ${best && !type.neutral && results.length > 1 ? `<span class="record__best">${isPb ? '★ es tu récord' : `récord ${esc(formatWithUnit(type, best.value))}`}</span>` : ''}
                </div>
              </li>`;
            })
            .join('')}
        </ul>
      </section>`
    : `<section class="card">
        <h2>Testeos físicos</h2>
        ${emptyState('Todavía no cargaste ningún testeo. El Bronco es un buen punto de partida.', 'Cargar un testeo', 'new-test')}
      </section>`;

  viewEl.innerHTML = `
    <section class="card">
      <h2>La temporada hasta acá</h2>
      ${seasonCards}
    </section>
    ${ratingChart}
    ${testsSummary}
    <div class="fab-row">
      <button class="btn btn--primary" data-action="new-match">+ Partido</button>
      <button class="btn" data-action="new-test">+ Testeo</button>
    </div>`;
}

// --- Vista: Partidos -------------------------------------------------------

function renderPartidos() {
  const matches = store.getMatches();

  if (!matches.length) {
    viewEl.innerHTML = `<section class="card">
      <h2>Partidos</h2>
      ${emptyState('Cargá tu primer partido apenas termine el próximo encuentro, mientras lo tenés fresco.', 'Cargar partido', 'new-match')}
    </section>`;
    return;
  }

  const cards = matches
    .map((match) => {
      const success = store.tackleSuccess(match.tackles, match.tacklesMissed);
      const points = store.matchPoints(match);
      const score =
        match.teamScore !== '' && match.teamScore != null && match.opponentScore !== '' && match.opponentScore != null
          ? `${match.teamScore} - ${match.opponentScore}`
          : null;
      const result =
        score && Number(match.teamScore) !== Number(match.opponentScore)
          ? Number(match.teamScore) > Number(match.opponentScore)
            ? 'win'
            : 'loss'
          : score
            ? 'draw'
            : '';

      const chips = [
        match.minutes ? `${match.minutes} min` : null,
        success !== null ? `${Math.round(success)}% tackle (${Number(match.tackles) || 0}/${(Number(match.tackles) || 0) + (Number(match.tacklesMissed) || 0)})` : null,
        match.metres ? `${match.metres} m` : null,
        match.carries ? `${match.carries} carreras` : null,
        match.lineBreaks ? `${match.lineBreaks} quiebres` : null,
        match.turnoversWon ? `${match.turnoversWon} turnovers` : null,
        points ? `${points} pts` : null,
        match.rating ? `nota ${match.rating}` : null,
      ].filter(Boolean);

      return `<article class="card match">
        <header class="match__head">
          <div>
            <h3 class="match__title">vs ${esc(match.opponent || 'Rival')}</h3>
            <p class="match__meta">${esc(formatDate(match.date))}${match.competition ? ` · ${esc(match.competition)}` : ''}${match.position ? ` · ${esc(positionLabel(match.position))}` : ''}</p>
          </div>
          ${score ? `<span class="score score--${result}">${esc(score)}</span>` : ''}
        </header>
        ${chips.length ? `<ul class="chips">${chips.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
        ${match.notes ? `<p class="match__notes">${esc(match.notes)}</p>` : ''}
        <footer class="row-actions">
          <button class="btn btn--ghost" data-action="edit-match" data-id="${esc(match.id)}">Editar</button>
          <button class="btn btn--ghost btn--danger" data-action="delete-match" data-id="${esc(match.id)}">Borrar</button>
        </footer>
      </article>`;
    })
    .join('');

  viewEl.innerHTML = `
    <div class="view-head">
      <h2>Partidos <span class="count">${matches.length}</span></h2>
      <button class="btn btn--primary" data-action="new-match">+ Partido</button>
    </div>
    ${cards}`;
}

// --- Vista: Testeos --------------------------------------------------------

function renderTesteos() {
  const groups = TEST_TYPES.map((type) => ({ type, results: store.getTestsByType(type.id) })).filter(
    (group) => group.results.length > 0
  );

  const bronco = getTestType('bronco');
  const broncoNote = `<section class="card card--note">
    <h3>Sobre el Bronco</h3>
    <p>${esc(bronco.description)} Se corre sin parar y se toma el tiempo total. Es el test de resistencia
    estándar del rugby, así que conviene repetirlo siempre en las mismas condiciones (misma cancha,
    mismo momento del día, calzado parecido) para que los tiempos sean comparables entre sí.</p>
  </section>`;

  if (!groups.length) {
    viewEl.innerHTML = `<section class="card">
      <h2>Testeos físicos</h2>
      ${emptyState('Todavía no cargaste ningún testeo.', 'Cargar testeo', 'new-test')}
    </section>
    ${broncoNote}`;
    return;
  }

  const sections = groups
    .map(({ type, results }) => {
      const best = bestResult(type, results);
      const points = results.map((r) => ({ label: shortDate(r.date), value: r.value }));
      const highlightIndex = best ? results.findIndex((r) => r.id === best.id) : -1;

      const rows = [...results]
        .reverse()
        .map((result) => {
          const isBest = best && result.id === best.id;
          return `<li class="test-row${isBest ? ' is-best' : ''}">
            <span class="test-row__date">${esc(formatDate(result.date))}</span>
            <span class="test-row__value">${esc(formatWithUnit(type, result.value))}${isBest ? ' ★' : ''}</span>
            ${result.notes ? `<span class="test-row__notes">${esc(result.notes)}</span>` : ''}
            <span class="test-row__actions">
              <button class="btn btn--ghost" data-action="edit-test" data-id="${esc(result.id)}">Editar</button>
              <button class="btn btn--ghost btn--danger" data-action="delete-test" data-id="${esc(result.id)}">Borrar</button>
            </span>
          </li>`;
        })
        .join('');

      const first = results[0];
      const last = results.at(-1);
      let delta = '';
      if (results.length > 1 && !type.neutral) {
        const improved = type.lowerIsBetter ? last.value < first.value : last.value > first.value;
        const diff = Math.abs(last.value - first.value);
        // Las diferencias de tiempo se leen mejor en segundos que como mm:ss.
        const diffText = type.format === 'time' ? `${diff.toFixed(1)} s` : `${formatValue(type, diff)} ${type.unit}`;
        delta = `<p class="card__sub">${improved ? 'Mejoraste' : 'Bajaste'} ${esc(diffText)} desde el ${esc(formatDate(first.date))}.</p>`;
      }

      return `<section class="card">
        <h2>${esc(type.name)}</h2>
        ${delta}
        ${lineChart(points, { formatter: (n) => formatValue(type, n), highlightIndex })}
        <ul class="test-list">${rows}</ul>
      </section>`;
    })
    .join('');

  viewEl.innerHTML = `
    <div class="view-head">
      <h2>Testeos físicos</h2>
      <button class="btn btn--primary" data-action="new-test">+ Testeo</button>
    </div>
    ${sections}
    ${broncoNote}`;
}

// --- Vista: Datos ----------------------------------------------------------

function renderDatos() {
  const profile = store.getProfile();
  const matches = store.getMatches();
  const tests = store.getTests();

  const perOpponent = Object.entries(
    matches.reduce((acc, match) => {
      const key = match.opponent?.trim() || 'Sin rival';
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {})
  )
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  viewEl.innerHTML = `
    <section class="card">
      <h2>Mi perfil</h2>
      <form id="profile-form" class="form">
        <label class="field">
          <span>Nombre</span>
          <input name="name" value="${esc(profile.name)}" autocomplete="name" />
        </label>
        <label class="field">
          <span>Club</span>
          <input name="club" value="${esc(profile.club)}" />
        </label>
        <label class="field">
          <span>Categoría</span>
          <input name="category" value="${esc(profile.category)}" />
        </label>
        <button class="btn btn--primary" type="submit">Guardar perfil</button>
      </form>
    </section>

    <section class="card">
      <h2>Copia de seguridad</h2>
      <p class="card__sub">Tus datos se guardan solo en este dispositivo. Si borrás el navegador o cambiás
      de teléfono, se pierden: bajate el archivo cada tanto y guardalo en tu Drive.</p>
      <div class="row-actions">
        <button class="btn btn--primary" data-action="export">Descargar mis datos</button>
        <button class="btn" data-action="import">Restaurar desde archivo</button>
      </div>
      <input type="file" id="import-input" accept="application/json,.json" hidden />
      <p class="card__sub">${matches.length} partido${matches.length === 1 ? '' : 's'} y ${tests.length} testeo${tests.length === 1 ? '' : 's'} guardados.</p>
    </section>

    ${
      perOpponent.length
        ? `<section class="card">
            <h2>Partidos por rival</h2>
            ${barList(perOpponent)}
          </section>`
        : ''
    }

    <section class="card card--danger">
      <h2>Borrar todo</h2>
      <p class="card__sub">Elimina todos los partidos y testeos de este dispositivo. No se puede deshacer.</p>
      <button class="btn btn--danger" data-action="clear">Borrar todos mis datos</button>
    </section>`;

  document.getElementById('profile-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    store.saveProfile(data);
    renderProfileLine();
    toast('Perfil guardado');
  });
}

// --- Formularios -----------------------------------------------------------

function numberField(name, label, value, extra = {}) {
  const attrs = Object.entries({ min: 0, step: 1, ...extra })
    .map(([key, val]) => `${key}="${esc(val)}"`)
    .join(' ');
  return `<label class="field field--num">
    <span>${esc(label)}</span>
    <input type="number" inputmode="numeric" name="${esc(name)}" value="${esc(value ?? '')}" ${attrs} />
  </label>`;
}

function openMatchForm(matchId) {
  const match = matchId ? store.getMatch(matchId) : null;
  const m = match ?? { date: today() };

  dialogFormEl.innerHTML = `
    <header class="dialog__head">
      <h2>${match ? 'Editar partido' : 'Nuevo partido'}</h2>
      <button class="btn btn--ghost" type="button" data-action="close">Cerrar</button>
    </header>
    <div class="dialog__body">
      <input type="hidden" name="id" value="${esc(m.id ?? '')}" />

      <fieldset class="fieldset">
        <legend>El partido</legend>
        <label class="field">
          <span>Fecha</span>
          <input type="date" name="date" value="${esc(m.date)}" required />
        </label>
        <label class="field">
          <span>Rival</span>
          <input name="opponent" value="${esc(m.opponent ?? '')}" placeholder="Ej: Universitario" />
        </label>
        <label class="field">
          <span>Torneo</span>
          <input name="competition" value="${esc(m.competition ?? '')}" placeholder="Ej: Oficial URT M15" />
        </label>
        <label class="field">
          <span>Puesto</span>
          <select name="position">
            <option value="">Sin especificar</option>
            ${POSITIONS.map((p) => `<option value="${esc(p.value)}"${m.position === p.value ? ' selected' : ''}>${esc(p.label)}</option>`).join('')}
          </select>
        </label>
        <div class="field-row">
          ${numberField('minutes', 'Minutos jugados', m.minutes, { max: 100 })}
          ${numberField('teamScore', 'Puntos equipo', m.teamScore)}
          ${numberField('opponentScore', 'Puntos rival', m.opponentScore)}
        </div>
      </fieldset>

      <fieldset class="fieldset">
        <legend>Defensa</legend>
        <div class="field-row">
          ${numberField('tackles', 'Tackles', m.tackles)}
          ${numberField('tacklesMissed', 'Tackles errados', m.tacklesMissed)}
          ${numberField('turnoversWon', 'Turnovers ganados', m.turnoversWon)}
          ${numberField('penaltiesConceded', 'Penales cometidos', m.penaltiesConceded)}
        </div>
      </fieldset>

      <fieldset class="fieldset">
        <legend>Ataque</legend>
        <div class="field-row">
          ${numberField('carries', 'Carreras', m.carries)}
          ${numberField('metres', 'Metros ganados', m.metres)}
          ${numberField('lineBreaks', 'Quiebres', m.lineBreaks)}
          ${numberField('defendersBeaten', 'Rivales superados', m.defendersBeaten)}
          ${numberField('passes', 'Pases', m.passes)}
          ${numberField('handlingErrors', 'Knock-ons / errores', m.handlingErrors)}
        </div>
      </fieldset>

      <fieldset class="fieldset">
        <legend>Puntos</legend>
        <div class="field-row">
          ${numberField('tries', 'Tries', m.tries)}
          ${numberField('conversions', 'Conversiones', m.conversions)}
          ${numberField('penaltyGoals', 'Penales convertidos', m.penaltyGoals)}
        </div>
      </fieldset>

      <fieldset class="fieldset">
        <legend>Formación fija y rucks <span class="legend-hint">(si te toca)</span></legend>
        <div class="field-row">
          ${numberField('ruckArrivals', 'Rucks', m.ruckArrivals)}
          ${numberField('lineoutsWon', 'Line-outs ganados', m.lineoutsWon)}
          ${numberField('lineoutsLost', 'Line-outs perdidos', m.lineoutsLost)}
          ${numberField('scrums', 'Scrums', m.scrums)}
          ${numberField('kicks', 'Patadas', m.kicks)}
        </div>
      </fieldset>

      <fieldset class="fieldset">
        <legend>Mi valoración</legend>
        ${numberField('rating', 'Nota del 1 al 10', m.rating, { min: 1, max: 10, step: 0.5 })}
        <label class="field">
          <span>Qué salió bien y qué mejoro</span>
          <textarea name="notes" rows="3" placeholder="Ej: bien en el ruck, tengo que bajar más el hombro en el tackle">${esc(m.notes ?? '')}</textarea>
        </label>
      </fieldset>
    </div>
    <footer class="dialog__foot">
      <button class="btn" type="button" data-action="close">Cancelar</button>
      <button class="btn btn--primary" type="submit" value="save">Guardar partido</button>
    </footer>`;

  dialogFormEl.dataset.kind = 'match';
  dialogEl.showModal();
}

function testValueField(type, value) {
  if (type.format === 'time') {
    return `<label class="field">
      <span>Tiempo (mm:ss)</span>
      <input name="value" value="${esc(value ?? '')}" inputmode="decimal" placeholder="Ej: 4:52.3" required />
      <small class="field__hint">También podés escribirlo en segundos.</small>
    </label>`;
  }
  return `<label class="field">
    <span>Resultado (${esc(type.unit)})</span>
    <input type="number" name="value" value="${esc(value ?? '')}" step="${esc(type.step ?? '0.01')}" min="0" inputmode="decimal" required />
  </label>`;
}

function openTestForm(testId) {
  const test = testId ? store.getTests().find((t) => t.id === testId) : null;
  const type = getTestType(test?.typeId) ?? TEST_TYPES[0];
  const rawValue = test ? formatValue(type, test.value) : '';

  dialogFormEl.innerHTML = `
    <header class="dialog__head">
      <h2>${test ? 'Editar testeo' : 'Nuevo testeo'}</h2>
      <button class="btn btn--ghost" type="button" data-action="close">Cerrar</button>
    </header>
    <div class="dialog__body">
      <input type="hidden" name="id" value="${esc(test?.id ?? '')}" />
      <label class="field">
        <span>Test</span>
        <select name="typeId" id="test-type-select"${test ? ' disabled' : ''}>
          ${TEST_TYPES.map((t) => `<option value="${esc(t.id)}"${t.id === type.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}
        </select>
        ${test ? `<input type="hidden" name="typeId" value="${esc(type.id)}" />` : ''}
      </label>
      <p class="field__hint" id="test-description">${esc(type.description)}</p>
      <label class="field">
        <span>Fecha</span>
        <input type="date" name="date" value="${esc(test?.date ?? today())}" required />
      </label>
      <div id="test-value-field">${testValueField(type, rawValue)}</div>
      <label class="field">
        <span>Notas</span>
        <textarea name="notes" rows="2" placeholder="Ej: cancha mojada, después de un entrenamiento fuerte">${esc(test?.notes ?? '')}</textarea>
      </label>
    </div>
    <footer class="dialog__foot">
      <button class="btn" type="button" data-action="close">Cancelar</button>
      <button class="btn btn--primary" type="submit" value="save">Guardar testeo</button>
    </footer>`;

  dialogFormEl.dataset.kind = 'test';

  const select = document.getElementById('test-type-select');
  if (!test) {
    select.addEventListener('change', () => {
      const nextType = getTestType(select.value);
      document.getElementById('test-value-field').innerHTML = testValueField(nextType, '');
      document.getElementById('test-description').textContent = nextType.description;
    });
  }

  dialogEl.showModal();
}

function submitMatch(data) {
  const numeric = [
    'minutes', 'teamScore', 'opponentScore', 'tackles', 'tacklesMissed', 'turnoversWon',
    'penaltiesConceded', 'carries', 'metres', 'lineBreaks', 'defendersBeaten', 'passes',
    'handlingErrors', 'tries', 'conversions', 'penaltyGoals', 'ruckArrivals', 'lineoutsWon',
    'lineoutsLost', 'scrums', 'kicks', 'rating',
  ];

  const match = { id: data.id || undefined };
  for (const [key, value] of Object.entries(data)) {
    if (key === 'id') continue;
    match[key] = numeric.includes(key) ? (value === '' ? null : Number(value)) : value.trim();
  }

  store.saveMatch(match);
  toast(data.id ? 'Partido actualizado' : 'Partido guardado');
}

function submitTest(data) {
  const type = getTestType(data.typeId);
  const value = type.format === 'time' ? parseTime(data.value) : Number(data.value);

  if (value === null || !Number.isFinite(value)) {
    toast('Revisá el resultado: no se entiende ese valor.');
    return false;
  }

  store.saveTest({
    id: data.id || undefined,
    typeId: data.typeId,
    date: data.date,
    value,
    notes: data.notes.trim(),
  });
  toast(data.id ? 'Testeo actualizado' : 'Testeo guardado');
  return true;
}

// --- Datos: exportar / importar --------------------------------------------

function exportData() {
  const blob = new Blob([store.exportData()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `rendimiento-rugby-${today()}.json`;
  link.click();
  URL.revokeObjectURL(url);
  toast('Archivo descargado');
}

function importFromFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      store.importData(String(reader.result));
      render();
      renderProfileLine();
      toast('Datos restaurados');
    } catch (error) {
      console.error(error);
      toast('No pude leer ese archivo.');
    }
  };
  reader.readAsText(file);
}

// --- Router y eventos ------------------------------------------------------

const VIEWS = {
  resumen: renderResumen,
  partidos: renderPartidos,
  testeos: renderTesteos,
  datos: renderDatos,
};

function render() {
  VIEWS[currentView]();
  viewEl.scrollTop = 0;
}

function renderProfileLine() {
  const { name, club, category } = store.getProfile();
  document.getElementById('profile-line').textContent = [name, club, category].filter(Boolean).join(' · ');
}

function setView(view) {
  currentView = view;
  for (const tab of document.querySelectorAll('.tab')) {
    const isCurrent = tab.dataset.view === view;
    tab.toggleAttribute('aria-current', isCurrent);
    if (isCurrent) tab.setAttribute('aria-current', 'page');
  }
  render();
}

document.querySelector('.tabs').addEventListener('click', (event) => {
  const tab = event.target.closest('.tab');
  if (tab) setView(tab.dataset.view);
});

document.body.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;

  switch (action) {
    case 'new-match':
      openMatchForm(null);
      break;
    case 'edit-match':
      openMatchForm(id);
      break;
    case 'delete-match':
      if (confirm('¿Borrar este partido?')) {
        store.deleteMatch(id);
        render();
        toast('Partido borrado');
      }
      break;
    case 'new-test':
      openTestForm(null);
      break;
    case 'edit-test':
      openTestForm(id);
      break;
    case 'delete-test':
      if (confirm('¿Borrar este testeo?')) {
        store.deleteTest(id);
        render();
        toast('Testeo borrado');
      }
      break;
    case 'close':
      dialogEl.close();
      break;
    case 'export':
      exportData();
      break;
    case 'import':
      document.getElementById('import-input').click();
      break;
    case 'clear':
      if (confirm('Esto borra TODOS tus partidos y testeos. ¿Seguro?')) {
        store.clearAll();
        render();
        renderProfileLine();
        toast('Todo borrado');
      }
      break;
  }
});

document.body.addEventListener('change', (event) => {
  if (event.target.id !== 'import-input') return;
  const [file] = event.target.files;
  if (file) importFromFile(file);
  event.target.value = '';
});

dialogFormEl.addEventListener('submit', (event) => {
  // Los botones con data-action="close" no envían el formulario, así que acá siempre es "guardar".
  const data = Object.fromEntries(new FormData(dialogFormEl));
  const kind = dialogFormEl.dataset.kind;

  if (kind === 'match') {
    submitMatch(data);
  } else if (!submitTest(data)) {
    event.preventDefault(); // valor inválido: dejamos el diálogo abierto
    return;
  }
  render();
});

// --- Arranque --------------------------------------------------------------

renderProfileLine();
setView('resumen');

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((error) => console.warn('SW no registrado', error));
  });
}
