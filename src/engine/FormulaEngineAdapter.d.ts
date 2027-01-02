export type CellPrimitive = string | number | boolean | null;

export type WhitelistedFunctionName =
  | 'SUM'
  | 'IF'
  | 'IFS'
  | 'IFERROR'
  | 'SUMIFS'
  | 'COUNTIFS'
  | 'VLOOKUP'
  | 'XLOOKUP'
  | 'INDEX'
  | 'MATCH'
  | 'LEFT'
  | 'RIGHT'
  | 'MID'
  | 'TRIM'
  | 'TEXT'
  | 'CONCAT'
  | 'ROUND'
  | 'SUMPRODUCT';

export interface FormulaErrorLike {
  readonly code: '#N/A' | '#VALUE!' | '#REF!' | '#DIV/0!' | '#NAME?' | '#NUM!' | '#ERROR!';
  readonly detail: string;
  readonly isFormulaError: true;
}

export type CellValue = CellPrimitive | FormulaErrorLike;

export interface DatasetGridInput {
  sheetName?: string;
  headers: readonly string[];
  rows: readonly (readonly CellPrimitive[])[];
  startRow?: number;
  extraCells?: Readonly<Record<string, CellPrimitive>>;
}

export interface RawMatrixGridInput {
  matrix: readonly (readonly CellPrimitive[])[];
  extraCells?: Readonly<Record<string, CellPrimitive>>;
}

export type SheetGridInput = DatasetGridInput | RawMatrixGridInput | readonly (readonly CellPrimitive[])[];

export interface EvaluateOptions {
  /** If true, allow formulas without a leading '=' (default: false) */
  allowMissingEquals?: boolean;
  /** Maximum AST depth override (capped at 32) */
  maxDepth?: number;
}

export interface EvaluationResult {
  ok: boolean;
  value: CellValue;
  errorCode: string | null;
  errorDetail: string | null;
  usedFunctions: string[];
  referencedCells: string[];
  hasCellReference: boolean;
}

export interface SyntaxValidationResult {
  valid: boolean;
  errorCode: string | null;
  message: string | null;
  position: number;
  ast: unknown | null;
}

export interface QuestionTestCase {
  id: string;
  label: string;
  grid: SheetGridInput;
  expected: CellPrimitive;
  tolerance?: number;
}

export interface TestCaseRunResult {
  id: string;
  label: string;
  passed: boolean;
  expected: CellPrimitive;
  actual: CellValue;
  errorCode: string | null;
  errorDetail: string | null;
}

export interface TestSuiteResult {
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  results: TestCaseRunResult[];
  usedFunctions: string[];
  hasCellReference: boolean;
}

export interface EngineMetadata {
  name: string;
  version: string;
  license: 'MIT';
  supportedFunctions: readonly WhitelistedFunctionName[];
}

export interface FormulaEngineAdapter {
  readonly name: string;
  readonly version: string;
  readonly license: 'MIT';
  getEngineMeta(): EngineMetadata;
  getSupportedFunctions(): readonly WhitelistedFunctionName[];
  validateSyntax(formula: string): SyntaxValidationResult;
  extractFunctions(formula: string): string[];
  evaluate(formula: string, grid: SheetGridInput, options?: EvaluateOptions): EvaluationResult;
  evaluateAgainstTestCases(
    formula: string,
    testCases: readonly QuestionTestCase[],
    options?: EvaluateOptions
  ): TestSuiteResult;
}
