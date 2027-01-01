import { indexToColLetters, parseA1Reference } from '../engine/FormulaEngineAdapter.js';
import { isFormulaError } from '../engine/errors.js';

/**
 * Escape HTML entities to prevent XSS when rendering user formulas or dataset strings.
 * @param {unknown} raw
 * @returns {string}
 */
export function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Format a cell value cleanly for display inside the interactive spreadsheet table.
 * @param {unknown} value
 * @returns {string}
 */
export function formatDisplayValue(value) {
  if (value === null || value === undefined) return '';
  if (isFormulaError(value)) return value.code;
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'number') {
    return Number.isInteger(value) ? value.toLocaleString('en-US') : String(Number(value.toFixed(4)));
  }
  return String(value);
}

/**
 * Render an Excel-style A1-indexed spreadsheet table from a question's localized dataset.
 * Highlights lookup input cells (`extraCells`) and the target formula cell (`targetCell`).
 *
 * @param {{
 *   dataset: {
 *     sheetName?: string,
 *     headers: readonly string[],
 *     rows: readonly (readonly any[])[],
 *     startRow?: number,
 *     extraCells?: Readonly<Record<string, any>>,
 *   },
 *   targetCell: string,
 *   targetPreview?: { hasRun: boolean, ok: boolean, passed?: boolean, value: any } | null,
 *   targetLabel?: string,
 *   targetLegendText?: string,
 * }} params
 * @returns {string}
 */
export function renderSpreadsheetHtml({
  dataset,
  targetCell,
  targetPreview = null,
  targetLabel = 'fx',
  targetLegendText = targetCell,
}) {
  const startRowIdx = Math.max(0, (dataset.startRow ?? 1) - 1);
  const targetParsed = parseA1Reference(targetCell);

  // Determine grid bounds including dataset, extraCells, and targetCell
  let maxCol = Math.max(0, (dataset.headers?.length ?? 1) - 1);
  let maxRow = startRowIdx + (dataset.rows?.length ?? 0);

  /** @type {Map<string, any>} */
  const cellValues = new Map();
  /** @type {Set<string>} */
  const extraKeys = new Set();

  if (Array.isArray(dataset.headers)) {
    dataset.headers.forEach((h, c) => {
      cellValues.set(`${c}:${startRowIdx}`, h);
      if (c > maxCol) maxCol = c;
    });
  }

  if (Array.isArray(dataset.rows)) {
    dataset.rows.forEach((row, r) => {
      const rowIdx = startRowIdx + 1 + r;
      if (rowIdx > maxRow) maxRow = rowIdx;
      row.forEach((val, c) => {
        cellValues.set(`${c}:${rowIdx}`, val);
        if (c > maxCol) maxCol = c;
      });
    });
  }

  if (dataset.extraCells) {
    for (const [ref, val] of Object.entries(dataset.extraCells)) {
      const p = parseA1Reference(ref);
      if (!p) continue;
      cellValues.set(`${p.col}:${p.row}`, val);
      extraKeys.add(`${p.col}:${p.row}`);
      if (p.col > maxCol) maxCol = p.col;
      if (p.row > maxRow) maxRow = p.row;
    }
  }

  if (targetParsed) {
    if (targetParsed.col > maxCol) maxCol = targetParsed.col;
    if (targetParsed.row > maxRow) maxRow = targetParsed.row;
  }

  // Column header cells (A, B, C...)
  const colHeaders = [];
  for (let c = 0; c <= maxCol; c += 1) {
    const colLetter = indexToColLetters(c);
    const isTargetCol = targetParsed && targetParsed.col === c;
    colHeaders.push(
      `<th scope="col" class="sheet-col-header${isTargetCol ? ' is-target-axis' : ''}">${colLetter}</th>`
    );
  }

  // Body rows (1-indexed Excel rows)
  const bodyRows = [];
  for (let r = 0; r <= maxRow; r += 1) {
    const excelRowNum = r + 1;
    const isHeaderRow = r === startRowIdx;
    const isTargetRow = targetParsed && targetParsed.row === r;
    const cells = [];

    for (let c = 0; c <= maxCol; c += 1) {
      const key = `${c}:${r}`;
      const coord = `${indexToColLetters(c)}${excelRowNum}`;
      const isTarget = Boolean(targetParsed && targetParsed.col === c && targetParsed.row === r);
      const isExtra = extraKeys.has(key);
      const rawVal = cellValues.has(key) ? cellValues.get(key) : null;

      if (isTarget) {
        let cellStateClass = 'sheet-cell is-target';
        let displayText = targetLabel;
        if (targetPreview?.hasRun) {
          displayText = formatDisplayValue(targetPreview.value);
          if (targetPreview.passed) cellStateClass += ' is-target-pass';
          else if (!targetPreview.ok) cellStateClass += ' is-target-error';
          else cellStateClass += ' is-target-mismatch';
        }
        cells.push(
          `<td class="${cellStateClass}" data-cell="${coord}" data-action="focus-formula" role="button" tabindex="0" title="${escapeHtml(targetLegendText)}"><span class="target-cell-value">${escapeHtml(displayText)}</span></td>`
        );
        continue;
      }

      const isNumeric = typeof rawVal === 'number';
      const classes = ['sheet-cell'];
      if (isHeaderRow && rawVal !== null && !isExtra) classes.push('is-table-header');
      if (isExtra) classes.push(r === startRowIdx ? 'is-extra-header' : 'is-extra-cell');
      if (isNumeric) classes.push('is-numeric');

      // Preserve visible leading/trailing spaces subtly for data-cleaning drills (e.g. Q003)
      const hasEdgeSpaces = typeof rawVal === 'string' && rawVal !== rawVal.trim();
      const displayHtml = hasEdgeSpaces
        ? `<span class="cell-raw-spaces" title="Contains leading/trailing spaces">${escapeHtml(rawVal).replace(/ /g, '&nbsp;')}</span>`
        : escapeHtml(formatDisplayValue(rawVal));

      cells.push(`<td class="${classes.join(' ')}" data-cell="${coord}" title="${escapeHtml(coord)}">${displayHtml}</td>`);
    }

    bodyRows.push(
      `<tr><th scope="row" class="sheet-row-header${isTargetRow ? ' is-target-axis' : ''}">${excelRowNum}</th>${cells.join('')}</tr>`
    );
  }

  return `
    <div class="sheet-frame">
      <div class="sheet-tabbar">
        <span class="sheet-tab-pill">${escapeHtml(dataset.sheetName || 'Sheet1')}</span>
        <button type="button" class="sheet-coord-hint" data-action="focus-formula">
          🎯 ${escapeHtml(targetLegendText)}
        </button>
      </div>
      <div class="sheet-scroll" role="region" aria-label="${escapeHtml(dataset.sheetName || 'Spreadsheet')}" tabindex="0">
        <table class="sheet-table">
          <thead>
            <tr>
              <th class="sheet-corner" aria-hidden="true"></th>
              ${colHeaders.join('')}
            </tr>
          </thead>
          <tbody>
            ${bodyRows.join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
