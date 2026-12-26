import { ZodError } from 'zod';
import { badRequest } from '../utils/errors.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    try {
      const parsed = schema.parse(req[source]);
      req[source] = parsed;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        return next(badRequest('Validation failed', error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message
        }))));
      }
      return next(error);
    }
  };
}
