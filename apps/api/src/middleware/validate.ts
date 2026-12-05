import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { BadRequestError } from '../utils/errors.js';

interface ValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (schemas.body) {
        const res = schemas.body.safeParse(req.body);
        if (!res.success) {
          throw new BadRequestError('Invalid request body', 'VALIDATION_ERROR', res.error.flatten());
        }
        req.body = res.data;
      }
      if (schemas.query) {
        const res = schemas.query.safeParse(req.query);
        if (!res.success) {
          throw new BadRequestError(
            'Invalid query parameters',
            'VALIDATION_ERROR',
            res.error.flatten(),
          );
        }
        req.query = res.data;
      }
      if (schemas.params) {
        const res = schemas.params.safeParse(req.params);
        if (!res.success) {
          throw new BadRequestError('Invalid path parameters', 'VALIDATION_ERROR', res.error.flatten());
        }
        req.params = res.data;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
