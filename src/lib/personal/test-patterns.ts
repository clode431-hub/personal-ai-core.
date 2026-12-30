/**
 * Testing patterns for Personal AI Core.
 * Common patterns and utilities for writing tests.
 */

export type TestCase<TInput, TExpected> = {
  name: string;
  input: TInput;
  expected: TExpected;
  skip?: boolean;
};

export type TestSuite<TInput, TExpected> = {
  name: string;
  cases: TestCase<TInput, TExpected>[];
  setup?: () => void;
  teardown?: () => void;
};

export function runTestSuite<TInput, TExpected>(
  suite: TestSuite<TInput, TExpected>,
  testFn: (input: TInput) => TExpected,
  compare: (actual: TExpected, expected: TExpected) => boolean = (a, b) => a === b
): { passed: number; failed: number; skipped: number } {
  let passed = 0, failed = 0, skipped = 0;
  
  if (suite.setup) suite.setup();
  
  for (const tc of suite.cases) {
    if (tc.skip) { skipped++; continue; }
    try {
      const actual = testFn(tc.input);
      if (compare(actual, tc.expected)) passed++;
      else failed++;
    } catch {
      failed++;
    }
  }
  
  if (suite.teardown) suite.teardown();
  
  return { passed, failed, skipped };
}

export const TEST_PATTERNS = {
  AAA: "Arrange-Act-Assert: подготовка, действие, проверка",
  GivenWhenThen: "Given-When-Then: контекст, действие, результат",
  TableDriven: "Table-driven: тесты из таблицы данных",
  PropertyBased: "Property-based: проверка свойств",
  Snapshot: "Snapshot: сравнение с эталоном",
};

export function createTableDrivenTest<T>(
  cases: T[],
  testFn: (tc: T) => void
): void {
  for (const tc of cases) {
    testFn(tc);
  }
}
