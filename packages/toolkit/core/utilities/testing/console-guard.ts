import { afterAll, afterEach } from 'vitest';

type ConsoleLevel = 'error' | 'warn';

interface ExpectedMessage {
  readonly level: ConsoleLevel;
  readonly text: string;
  readonly optional: boolean;
  seen: boolean;
}

const LEVELS = ['error', 'warn'] as const;

let expected: ExpectedMessage[] = [];
let unexpected: string[] = [];

/**
 * Says that this test logs a `console.error` or `console.warn` that contains
 * `text`. The message may come more than once. The test fails when it never
 * comes, so an expectation cannot outlive the behavior.
 *
 * A test that asserts on the calls themselves can use
 * `vi.spyOn(console, …).mockImplementation(…)` instead. The guard does not see
 * a message that such a spy takes.
 *
 * Not exported from any package barrel. Import it from this file.
 *
 * @internal
 */
export function expectConsole(level: ConsoleLevel, text: string): void {
  expected.push({ level, text, optional: false, seen: false });
}

/**
 * Like {@link expectConsole}, but the message may stay away. Use it only for a
 * warning that the toolkit logs once per page load, because an earlier test in
 * the file may already have used it up.
 *
 * @internal
 */
export function allowConsole(level: ConsoleLevel, text: string): void {
  expected.push({ level, text, optional: true, seen: false });
}

/**
 * Fails a test that logs a `console.error` or `console.warn` that it did not
 * announce through {@link expectConsole}. The Vitest setup files call this
 * once per spec file.
 *
 * A message from outside a test, such as from `beforeAll` or a late timer,
 * fails the next test, or the file when no test follows.
 *
 * @internal
 */
export function installConsoleGuard(): void {
  for (const level of LEVELS) {
    console[level] = (...args: readonly unknown[]): void => {
      recordMessage(level, args.map(String).join(' '));
    };
  }

  afterEach(reportProblems);
  afterAll(reportProblems);
}

function recordMessage(level: ConsoleLevel, message: string): void {
  const matches = expected.filter(
    (entry) => entry.level === level && message.includes(entry.text),
  );
  for (const match of matches) match.seen = true;
  if (matches.length === 0) {
    unexpected.push(`console.${level}: ${message}`);
  }
}

function reportProblems(): void {
  const problems = [
    ...unexpected.map((message) => `Unexpected ${message}`),
    ...expected
      .filter(({ optional, seen }) => !optional && !seen)
      .map(({ level, text }) => `Missing console.${level}: ${text}`),
  ];
  expected = [];
  unexpected = [];

  if (problems.length > 0) {
    throw new Error(
      `${problems.join('\n')}\n\nFix the cause, or announce the message with expectConsole().`,
    );
  }
}
