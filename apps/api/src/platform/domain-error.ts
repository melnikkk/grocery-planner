export type DomainErrorKind = 'not-found' | 'conflict';

export class DomainError extends Error {
  constructor(
    readonly kind: DomainErrorKind,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export const notFound = (): DomainError => new DomainError('not-found', 'NOT_FOUND', 'Not found');
