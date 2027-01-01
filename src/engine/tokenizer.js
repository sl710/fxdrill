import { FormulaSyntaxError } from './errors.js';
import { ENGINE_LIMITS, parseA1Reference } from './FormulaEngineAdapter.js';

export const TokenType = Object.freeze({
  NUMBER: 'NUMBER',
  STRING: 'STRING',
  BOOLEAN: 'BOOLEAN',
  CELL: 'CELL',
  IDENT: 'IDENT',
  OP: 'OP',
  COMMA: 'COMMA',
  COLON: 'COLON',
  LPAREN: 'LPAREN',
  RPAREN: 'RPAREN',
  EOF: 'EOF',
});

const FULLWIDTH_PATTERN = /[＝（），「」“”‘’；：]/;

/**
 * Tokenize an Excel formula string safely (no regex backtracking, strict length limit).
 * @param {string} rawFormula
 * @param {{ allowMissingEquals?: boolean }} [options]
 */
export function tokenize(rawFormula, options = {}) {
  if (typeof rawFormula !== 'string') {
    throw new FormulaSyntaxError('INVALID_INPUT', 'Formula must be a string', 0);
  }

  const trimmed = rawFormula.trim();
  if (trimmed.length === 0) {
    throw new FormulaSyntaxError('EMPTY_FORMULA', 'Formula cannot be empty', 0);
  }
  if (trimmed.length > ENGINE_LIMITS.MAX_FORMULA_LENGTH) {
    throw new FormulaSyntaxError(
      'FORMULA_TOO_LONG',
      `Formula exceeds maximum length of ${ENGINE_LIMITS.MAX_FORMULA_LENGTH} characters`,
      ENGINE_LIMITS.MAX_FORMULA_LENGTH
    );
  }

  const fwMatch = FULLWIDTH_PATTERN.exec(trimmed);
  if (fwMatch) {
    throw new FormulaSyntaxError(
      'FULLWIDTH_CHARACTER',
      `Full-width punctuation detected: "${fwMatch[0]}"`,
      fwMatch.index
    );
  }

  const hasLeadingEquals = trimmed.startsWith('=');
  if (!hasLeadingEquals && !options.allowMissingEquals) {
    throw new FormulaSyntaxError('MISSING_LEADING_EQUALS', 'Formula must start with "="', 0);
  }

  let i = hasLeadingEquals ? 1 : 0;
  const len = trimmed.length;
  const tokens = [];

  while (i < len) {
    const ch = trimmed[i];

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i += 1;
      continue;
    }

    // String literal ("..." with "" escaping)
    if (ch === '"') {
      const start = i;
      i += 1;
      let value = '';
      let closed = false;
      while (i < len) {
        if (trimmed[i] === '"') {
          if (i + 1 < len && trimmed[i + 1] === '"') {
            value += '"';
            i += 2;
            continue;
          }
          closed = true;
          i += 1;
          break;
        }
        value += trimmed[i];
        i += 1;
      }
      if (!closed) {
        throw new FormulaSyntaxError('UNCLOSED_STRING', 'Unclosed double-quoted string literal', start);
      }
      tokens.push({ type: TokenType.STRING, value, start, end: i });
      continue;
    }

    // Number literal
    if ((ch >= '0' && ch <= '9') || (ch === '.' && i + 1 < len && trimmed[i + 1] >= '0' && trimmed[i + 1] <= '9')) {
      const start = i;
      let hasDot = false;
      while (i < len) {
        const c = trimmed[i];
        if (c >= '0' && c <= '9') {
          i += 1;
        } else if (c === '.' && !hasDot) {
          hasDot = true;
          i += 1;
        } else {
          break;
        }
      }
      // Optional scientific notation (e.g. 1e5, 2.5E-3)
      if (i < len && (trimmed[i] === 'e' || trimmed[i] === 'E')) {
        const expStart = i;
        let j = i + 1;
        if (j < len && (trimmed[j] === '+' || trimmed[j] === '-')) j += 1;
        const digitStart = j;
        while (j < len && trimmed[j] >= '0' && trimmed[j] <= '9') j += 1;
        if (j > digitStart) {
          i = j;
        } else {
          i = expStart;
        }
      }
      const rawNum = trimmed.slice(start, i);
      const parsedNum = Number(rawNum);
      if (!Number.isFinite(parsedNum)) {
        throw new FormulaSyntaxError('INVALID_NUMBER', `Invalid numeric literal: ${rawNum}`, start);
      }
      tokens.push({ type: TokenType.NUMBER, value: parsedNum, raw: rawNum, start, end: i });
      continue;
    }

    // Two-character comparison operators
    const two = trimmed.slice(i, i + 2);
    if (two === '<>' || two === '<=' || two === '>=') {
      tokens.push({ type: TokenType.OP, value: two, start: i, end: i + 2 });
      i += 2;
      continue;
    }

    // Single-character operators and punctuation
    if ('+-*/^&=<>%'.includes(ch)) {
      tokens.push({ type: TokenType.OP, value: ch, start: i, end: i + 1 });
      i += 1;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: TokenType.COMMA, value: ',', start: i, end: i + 1 });
      i += 1;
      continue;
    }
    if (ch === ':') {
      tokens.push({ type: TokenType.COLON, value: ':', start: i, end: i + 1 });
      i += 1;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: TokenType.LPAREN, value: '(', start: i, end: i + 1 });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: TokenType.RPAREN, value: ')', start: i, end: i + 1 });
      i += 1;
      continue;
    }

    // Identifiers, Booleans, and Cell references ($A$1, A1, SUMIFS, TRUE, etc.)
    if (ch === '$' || (ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch === '_') {
      const start = i;
      while (
        i < len &&
        (trimmed[i] === '$' ||
          trimmed[i] === '_' ||
          trimmed[i] === '.' ||
          (trimmed[i] >= 'A' && trimmed[i] <= 'Z') ||
          (trimmed[i] >= 'a' && trimmed[i] <= 'z') ||
          (trimmed[i] >= '0' && trimmed[i] <= '9'))
      ) {
        i += 1;
      }
      const raw = trimmed.slice(start, i);
      const upper = raw.toUpperCase();

      // Look ahead for '(' to distinguish function calls from cell refs/booleans
      let look = i;
      while (look < len && (trimmed[look] === ' ' || trimmed[look] === '\t')) look += 1;
      const followedByParen = look < len && trimmed[look] === '(';

      if (!followedByParen && (upper === 'TRUE' || upper === 'FALSE')) {
        tokens.push({ type: TokenType.BOOLEAN, value: upper === 'TRUE', raw, start, end: i });
        continue;
      }

      if (!followedByParen && parseA1Reference(raw)) {
        tokens.push({ type: TokenType.CELL, value: raw, start, end: i });
        continue;
      }

      tokens.push({ type: TokenType.IDENT, value: upper, raw, start, end: i });
      continue;
    }

    throw new FormulaSyntaxError('UNEXPECTED_CHARACTER', `Unexpected character "${ch}"`, i);
  }

  tokens.push({ type: TokenType.EOF, value: null, start: len, end: len });
  return { tokens, hasLeadingEquals };
}
