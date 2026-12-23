import { apiErrorSchema, type ApiError } from '@grocery-planner/shared';

const notFound: ApiError = apiErrorSchema.parse({
  error: { code: 'NOT_FOUND', message: 'Not found', details: {} },
});

document.title = notFound.error.message;
