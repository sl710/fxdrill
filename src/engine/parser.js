import { FormulaSyntaxError } from './errors.js';
import { ENGINE_LIMITS, parseA1Reference } from './FormulaEngineAdapter.js';
import { tokenize, TokenType } from './tokenizer.js';

/**
 * Parse a formula into a safe, inspectable AST.
 * Grammar (low to high precedence):
 *   expr        -> comparison
 *   comparison  -> concat ( ('=' | '<>' | '<' | '<=' | '>' | '>=') concat )*
 *   concat      -> additive ( '&' additive )*
 *   additive    -> mult ( ('+' | '-') mult )*
 *   mult        -> power ( ('*' | '/') power )*
 *   power       -> unary ( '^' unary )*
 *   unary       -> ('+' | '-') unary | postfix
 *   postfix     -> primary ('%')*
 *   primary     -> NUMBER | STRING | BOOLEAN | rangeOrCell | funcCall | '(' expr ')'
 *
 * @param {string} rawFormula
 * @param {{ allowMissingEquals?: boolean, maxDepth?: number }} [options]
 */
export function parseFormula(rawFormula, options = {}) {
  const { tokens, hasLeadingEquals } = tokenize(rawFormula, options);
  const maxDepth = Math.min(options.maxDepth ?? ENGINE_LIMITS.MAX_AST_DEPTH, ENGINE_LIMITS.MAX_AST_DEPTH);

  let pos = 0;

  function peek(offset = 0) {
    return tokens[Math.min(pos + offset, tokens.length - 1)];
  }

  function advance() {
    const tok = tokens[pos];
    if (pos < tokens.length - 1) pos += 1;
    return tok;
  }

  function checkDepth(depth, token) {
    if (depth > maxDepth) {
      throw new FormulaSyntaxError(
        'MAX_DEPTH_EXCEEDED',
        `Formula nesting depth exceeds maximum (${maxDepth})`,
        token?.start ?? 0
      );
    }
  }

  function parseComparison(depth) {
    checkDepth(depth, peek());
    let left = parseConcat(depth + 1);
    while (
      peek().type === TokenType.OP &&
      (peek().value === '=' ||
        peek().value === '<>' ||
        peek().value === '<' ||
        peek().value === '<=' ||
        peek().value === '>' ||
        peek().value === '>=')
    ) {
      const op = advance();
      const right = parseConcat(depth + 1);
      left = { type: 'BinaryOp', operator: op.value, left, right, start: left.start, end: right.end };
    }
    return left;
  }

  function parseConcat(depth) {
    checkDepth(depth, peek());
    let left = parseAdditive(depth + 1);
    while (peek().type === TokenType.OP && peek().value === '&') {
      const op = advance();
      const right = parseAdditive(depth + 1);
      left = { type: 'BinaryOp', operator: op.value, left, right, start: left.start, end: right.end };
    }
    return left;
  }

  function parseAdditive(depth) {
    checkDepth(depth, peek());
    let left = parseMultiplicative(depth + 1);
    while (peek().type === TokenType.OP && (peek().value === '+' || peek().value === '-')) {
      const op = advance();
      const right = parseMultiplicative(depth + 1);
      left = { type: 'BinaryOp', operator: op.value, left, right, start: left.start, end: right.end };
    }
    return left;
  }

  function parseMultiplicative(depth) {
    checkDepth(depth, peek());
    let left = parsePower(depth + 1);
    while (peek().type === TokenType.OP && (peek().value === '*' || peek().value === '/')) {
      const op = advance();
      const right = parsePower(depth + 1);
      left = { type: 'BinaryOp', operator: op.value, left, right, start: left.start, end: right.end };
    }
    return left;
  }

  function parsePower(depth) {
    checkDepth(depth, peek());
    let left = parseUnary(depth + 1);
    while (peek().type === TokenType.OP && peek().value === '^') {
      const op = advance();
      const right = parseUnary(depth + 1);
      left = { type: 'BinaryOp', operator: op.value, left, right, start: left.start, end: right.end };
    }
    return left;
  }

  function parseUnary(depth) {
    checkDepth(depth, peek());
    if (peek().type === TokenType.OP && (peek().value === '+' || peek().value === '-')) {
      const op = advance();
      const operand = parseUnary(depth + 1);
      return { type: 'UnaryOp', operator: op.value, operand, start: op.start, end: operand.end };
    }
    return parsePostfix(depth + 1);
  }

  function parsePostfix(depth) {
    checkDepth(depth, peek());
    let node = parsePrimary(depth + 1);
    while (peek().type === TokenType.OP && peek().value === '%') {
      const op = advance();
      node = { type: 'PostfixPercent', operand: node, start: node.start, end: op.end };
    }
    return node;
  }

  function parsePrimary(depth) {
    checkDepth(depth, peek());
    const tok = peek();

    if (tok.type === TokenType.NUMBER) {
      advance();
      return { type: 'NumberLiteral', value: tok.value, start: tok.start, end: tok.end };
    }

    if (tok.type === TokenType.STRING) {
      advance();
      return { type: 'StringLiteral', value: tok.value, start: tok.start, end: tok.end };
    }

    if (tok.type === TokenType.BOOLEAN) {
      advance();
      return { type: 'BooleanLiteral', value: tok.value, start: tok.start, end: tok.end };
    }

    if (tok.type === TokenType.CELL) {
      const startTok = advance();
      const startRef = parseA1Reference(startTok.value);
      if (peek().type === TokenType.COLON) {
        advance(); // consume ':'
        const endTok = peek();
        if (endTok.type !== TokenType.CELL) {
          throw new FormulaSyntaxError(
            'INVALID_RANGE',
            'Expected cell reference after ":" in range expression',
            endTok.start
          );
        }
        advance();
        const endRef = parseA1Reference(endTok.value);
        return {
          type: 'RangeRef',
          raw: `${startTok.value}:${endTok.value}`,
          startRef,
          endRef,
          start: startTok.start,
          end: endTok.end,
        };
      }
      return {
        type: 'CellRef',
        raw: startTok.value,
        ref: startRef,
        start: startTok.start,
        end: startTok.end,
      };
    }

    if (tok.type === TokenType.IDENT) {
      const identTok = advance();
      if (peek().type === TokenType.LPAREN) {
        advance(); // consume '('
        const args = [];
        if (peek().type !== TokenType.RPAREN) {
          while (true) {
            if (peek().type === TokenType.COMMA) {
              // Allow omitted optional argument between commas (e.g. XLOOKUP(v, r1, r2, , -1))
              const commaTok = advance();
              args.push({ type: 'OmittedArg', start: commaTok.start, end: commaTok.start });
              continue;
            }
            if (peek().type === TokenType.RPAREN) {
              throw new FormulaSyntaxError(
                'EMPTY_ARGUMENT',
                `Empty argument in function ${identTok.value}()`,
                peek().start
              );
            }
            args.push(parseComparison(depth + 1));
            if (peek().type === TokenType.COMMA) {
              advance();
              continue;
            }
            break;
          }
        }
        if (peek().type !== TokenType.RPAREN) {
          throw new FormulaSyntaxError(
            'UNBALANCED_PARENTHESES',
            `Expected closing ")" for function ${identTok.value}()`,
            peek().start
          );
        }
        const closeTok = advance();
        return {
          type: 'FunctionCall',
          name: identTok.value,
          rawName: identTok.raw,
          args,
          start: identTok.start,
          end: closeTok.end,
        };
      }
      return {
        type: 'Identifier',
        name: identTok.value,
        raw: identTok.raw,
        start: identTok.start,
        end: identTok.end,
      };
    }

    if (tok.type === TokenType.LPAREN) {
      advance();
      const expr = parseComparison(depth + 1);
      if (peek().type !== TokenType.RPAREN) {
        throw new FormulaSyntaxError(
          'UNBALANCED_PARENTHESES',
          'Missing closing parenthesis ")"',
          peek().start
        );
      }
      advance();
      return expr;
    }

    if (tok.type === TokenType.EOF) {
      throw new FormulaSyntaxError('UNEXPECTED_EOF', 'Unexpected end of formula', tok.start);
    }

    throw new FormulaSyntaxError(
      'UNEXPECTED_TOKEN',
      `Unexpected token "${tok.value}"`,
      tok.start
    );
  }

  const ast = parseComparison(0);
  if (peek().type !== TokenType.EOF) {
    const leftover = peek();
    if (leftover.type === TokenType.RPAREN) {
      throw new FormulaSyntaxError(
        'UNBALANCED_PARENTHESES',
        'Extra closing parenthesis ")"',
        leftover.start
      );
    }
    throw new FormulaSyntaxError(
      'UNEXPECTED_TOKEN',
      `Unexpected trailing token "${leftover.value}"`,
      leftover.start
    );
  }

  return { ast, hasLeadingEquals };
}

/**
 * Depth-first AST traversal helper.
 * @param {any} node
 * @param {(node: any) => void} visitor
 */
export function walkAst(node, visitor) {
  if (!node || typeof node !== 'object') return;
  visitor(node);
  switch (node.type) {
    case 'BinaryOp':
      walkAst(node.left, visitor);
      walkAst(node.right, visitor);
      break;
    case 'UnaryOp':
    case 'PostfixPercent':
      walkAst(node.operand, visitor);
      break;
    case 'FunctionCall':
      for (const arg of node.args) {
        walkAst(arg, visitor);
      }
      break;
    default:
      break;
  }
}
