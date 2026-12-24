import { describe, expect, it } from 'vitest';
import { createLogger } from '../logger';
import { parseLogLine, type LogLine } from '../../../test/support/test-app';

const capture = () => {
  const lines: Array<LogLine> = [];
  const logger = createLogger({
    destination: { write: (line: string) => void lines.push(parseLogLine(line)) },
  });
  return { lines, logger };
};

describe('logger', () => {
  it('redacts personal data and credentials', () => {
    const { lines, logger } = capture();
    logger.info(
      {
        email: 'person@example.com',
        user: { name: 'Some Person', email: 'person@example.com' },
        headers: { cookie: 'session=abc', authorization: 'Bearer abc' },
        token: 'abc',
      },
      'event',
    );
    const text = JSON.stringify(lines);
    for (const secret of [
      'person@example.com',
      'Some Person',
      'session=abc',
      'Bearer abc',
      '"abc"',
    ]) {
      expect(text).not.toContain(secret);
    }
    expect(text).toContain('[redacted]');
  });

  it('logs errors without their message, which may hold query parameters', () => {
    const { lines, logger } = capture();
    const error = new Error('Failed query: insert ... params: person@example.com', {
      cause: Object.assign(new Error('duplicate key'), { code: '23505' }),
    });
    logger.error({ err: error }, 'failed');
    expect(lines[0]?.err).toMatchObject({ type: 'Error', code: '23505' });
    const text = JSON.stringify(lines);
    expect(text).not.toContain('person@example.com');
    expect(text).not.toContain('duplicate key');
  });
});
