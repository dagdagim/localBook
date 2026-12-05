import { Router } from 'express';
import { z } from 'zod';
import {
  createBusinessSchema,
  createServiceSchema,
  openingHourInputSchema,
  updateBusinessSchema,
  updateServiceSchema,
  upsertAvailabilitySlotSchema,
} from '@localbook/shared';
import { authenticate, optionalAuth, requireRole } from '../../middleware/auth.js';
import { imageUpload } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import * as businessesController from './businesses.controller.js';

export const businessesRouter = Router();

// Public discovery routes
businessesRouter.get('/', businessesController.list);
businessesRouter.get('/highlights', businessesController.highlights);
businessesRouter.get('/suggestions', businessesController.suggestions);

// Authenticated owner address geocoding (via Google Maps API with fallback)
businessesRouter.get(
  '/geocode',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  businessesController.geocode,
);

// Owner portfolio route (before /:slugOrId so 'owner' isn't captured as slug)
businessesRouter.get(
  '/owner/mine',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  businessesController.mine,
);

businessesRouter.get('/:slugOrId', optionalAuth, businessesController.detail);

// Owner CRUD & configuration routes
businessesRouter.post(
  '/',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  validate({ body: createBusinessSchema }),
  businessesController.create,
);
businessesRouter.patch(
  '/:id',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  validate({ body: updateBusinessSchema }),
  businessesController.update,
);
businessesRouter.post(
  '/:id/photos',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  imageUpload.single('image'),
  businessesController.uploadPhoto,
);
businessesRouter.patch(
  '/:id/photos/:photoId/cover',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  businessesController.setCover,
);
businessesRouter.delete(
  '/:id/photos/:photoId',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  businessesController.removePhoto,
);
businessesRouter.put(
  '/:id/hours',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  validate({ body: z.object({ openingHours: z.array(openingHourInputSchema).length(7) }) }),
  businessesController.updateHours,
);
businessesRouter.post(
  '/:id/availability-rules',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  validate({ body: upsertAvailabilitySlotSchema }),
  businessesController.createAvailabilityRule,
);
businessesRouter.delete(
  '/:id/availability-rules/:ruleId',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  businessesController.deleteAvailabilityRule,
);
businessesRouter.post(
  '/:id/services',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  validate({ body: createServiceSchema }),
  businessesController.addService,
);
businessesRouter.patch(
  '/:id/services/:serviceId',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  validate({ body: updateServiceSchema }),
  businessesController.updateService,
);
businessesRouter.delete(
  '/:id/services/:serviceId',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  businessesController.deleteService,
);
