import { describe, expect, it } from 'vitest';

import { apiErrorSchema } from '../api-error';

describe('apiErrorSchema', () => {
  it('accepts the documented error shape', () => {
    const body = { error: { code: 'PRODUCT_IN_USE', message: 'Product is in use', details: {} } };

    expect(apiErrorSchema.parse(body)).toEqual(body);
  });

  it('rejects a body without an error object', () => {
    expect(apiErrorSchema.safeParse({ code: 'PRODUCT_IN_USE' }).success).toBe(false);
  });

  it('rejects an empty code', () => {
    const body = { error: { code: '', message: 'Product is in use', details: {} } };

    expect(apiErrorSchema.safeParse(body).success).toBe(false);
  });
});
