import { pino, type DestinationStream, type Logger } from 'pino';

export type { Logger };

const redactedKeys = [
  'email',
  'name',
  'password',
  'token',
  'accessToken',
  'refreshToken',
  'idToken',
  'secret',
  'authorization',
  'cookie',
  'query',
  'body',
];

const stackFrames = (stack: string | undefined): Array<string> =>
  (stack ?? '')
    .split('\n')
    .filter((line) => line.startsWith('    at '))
    .map((line) => line.trim());

const errorCode = (error: Error): string | undefined => {
  const cause: unknown = error.cause;
  const candidates = [error, cause instanceof Error ? cause : undefined];
  for (const candidate of candidates) {
    if (candidate && 'code' in candidate && typeof candidate.code === 'string') {
      return candidate.code;
    }
  }
  return undefined;
};

// Messages are left out: database errors can carry query parameters and row values.
const serializeError = (error: unknown) =>
  error instanceof Error
    ? { type: error.constructor.name, code: errorCode(error), stack: stackFrames(error.stack) }
    : { type: typeof error };

interface LoggerOptions {
  level?: string;
  destination?: DestinationStream;
}

export const createLogger = ({ level = 'info', destination }: LoggerOptions = {}): Logger =>
  pino(
    {
      level,
      base: null,
      timestamp: pino.stdTimeFunctions.isoTime,
      formatters: { level: (label) => ({ level: label }) },
      serializers: { err: serializeError },
      redact: {
        paths: redactedKeys.flatMap((key) => [key, `*.${key}`]),
        censor: '[redacted]',
      },
    },
    destination,
  );
