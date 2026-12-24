export const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const apiError = (
  status: number,
  code: string,
  details: Record<string, unknown> = {},
): Response => json(status, { error: { code, message: 'Message', details } });
