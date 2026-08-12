// Gráficos en SVG puro: sin librerías, funciona offline.

const WIDTH = 320;
const HEIGHT = 140;
const PADDING = { top: 12, right: 10, bottom: 22, left: 34 };

const escapeText = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Gráfico de línea con puntos.
 * @param {{label: string, value: number}[]} points en orden cronológico
 * @param {{formatter?: (n: number) => string, highlightIndex?: number}} options
 */
export function lineChart(points, options = {}) {
  const { formatter = (n) => String(Math.round(n * 100) / 100), highlightIndex = -1 } = options;

  if (points.length === 0) {
    return '<p class="chart-empty">Sin datos todavía.</p>';
  }

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  // Con un solo dato, o todos iguales, damos un margen artificial para que la línea quede centrada.
  const span = max - min || Math.abs(max) * 0.1 || 1;
  const low = min - span * 0.15;
  const high = max + span * 0.15;

  const plotWidth = WIDTH - PADDING.left - PADDING.right;
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom;

  const x = (index) =>
    points.length === 1
      ? PADDING.left + plotWidth / 2
      : PADDING.left + (index / (points.length - 1)) * plotWidth;
  const y = (value) => PADDING.top + (1 - (value - low) / (high - low)) * plotHeight;

  const coords = points.map((point, index) => ({ ...point, cx: x(index), cy: y(point.value) }));
  const path = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.cx.toFixed(1)},${c.cy.toFixed(1)}`).join(' ');
  const area = `${path} L${coords.at(-1).cx.toFixed(1)},${(HEIGHT - PADDING.bottom).toFixed(1)} L${coords[0].cx.toFixed(1)},${(HEIGHT - PADDING.bottom).toFixed(1)} Z`;

  const gridLines = [max, min]
    .map(
      (value) => `
        <line class="chart-grid" x1="${PADDING.left}" y1="${y(value).toFixed(1)}"
              x2="${WIDTH - PADDING.right}" y2="${y(value).toFixed(1)}" />
        <text class="chart-axis" x="${PADDING.left - 5}" y="${(y(value) + 3.5).toFixed(1)}"
              text-anchor="end">${escapeText(formatter(value))}</text>`
    )
    .join('');

  const dots = coords
    .map((c, index) => {
      const isBest = index === highlightIndex;
      return `<circle class="chart-dot${isBest ? ' is-best' : ''}" cx="${c.cx.toFixed(1)}"
                cy="${c.cy.toFixed(1)}" r="${isBest ? 5 : 3.5}"><title>${escapeText(c.label)}: ${escapeText(formatter(c.value))}</title></circle>`;
    })
    .join('');

  const firstLabel = coords[0].label;
  const lastLabel = coords.at(-1).label;
  const endLabels =
    points.length > 1
      ? `<text class="chart-axis" x="${PADDING.left}" y="${HEIGHT - 6}">${escapeText(firstLabel)}</text>
         <text class="chart-axis" x="${WIDTH - PADDING.right}" y="${HEIGHT - 6}" text-anchor="end">${escapeText(lastLabel)}</text>`
      : `<text class="chart-axis" x="${(WIDTH / 2).toFixed(1)}" y="${HEIGHT - 6}" text-anchor="middle">${escapeText(firstLabel)}</text>`;

  return `<svg class="chart" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img"
               aria-label="Evolución: ${escapeText(formatter(points[0].value))} a ${escapeText(formatter(points.at(-1).value))}">
    ${gridLines}
    ${points.length > 1 ? `<path class="chart-area" d="${area}" />` : ''}
    ${points.length > 1 ? `<path class="chart-line" d="${path}" />` : ''}
    ${dots}
    ${endLabels}
  </svg>`;
}

/**
 * Barras horizontales simples, para comparar totales por categoría.
 * @param {{label: string, value: number}[]} rows
 */
export function barList(rows, formatter = (n) => String(n)) {
  if (!rows.length) return '<p class="chart-empty">Sin datos todavía.</p>';
  const max = Math.max(...rows.map((r) => r.value), 1);

  return `<ul class="bar-list">${rows
    .map(
      (row) => `<li>
        <span class="bar-label">${escapeText(row.label)}</span>
        <span class="bar-track"><span class="bar-fill" style="width:${((row.value / max) * 100).toFixed(1)}%"></span></span>
        <span class="bar-value">${escapeText(formatter(row.value))}</span>
      </li>`
    )
    .join('')}</ul>`;
}
