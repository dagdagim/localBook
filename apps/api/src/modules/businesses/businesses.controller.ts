import type { NextFunction, Request, Response } from 'express';
import { BadRequestError } from '../../utils/errors.js';
import * as businessesService from './businesses.service.js';

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const q = req.query as Record<string, string | undefined>;
    const result = await businessesService.searchBusinesses({
      q: q.q,
      category: q.category,
      subcategory: q.subcategory,
      city: q.city,
      neighborhood: q.neighborhood,
      priceTier: q.priceTier,
      minRating: q.minRating ? Number(q.minRating) : undefined,
      lat: q.lat ? Number(q.lat) : undefined,
      lng: q.lng ? Number(q.lng) : undefined,
      radiusKm: q.radiusKm ? Number(q.radiusKm) : undefined,
      availableOn: q.availableOn,
      featured: q.featured === 'true',
      sort: q.sort,
      page: q.page ? Number(q.page) : 1,
      limit: q.limit ? Number(q.limit) : 12,
    });

    res.json({ success: true, data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
}

export async function suggestions(req: Request, res: Response, next: NextFunction) {
  try {
    const term = typeof req.query.q === 'string' ? req.query.q : '';
    const data = await businessesService.getSearchSuggestions(term);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function highlights(_req: Request, res: Response, next: NextFunction) {
  try {
    const data = await businessesService.getHomepageHighlights();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function detail(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await businessesService.getBusinessDetail(req.params.slugOrId!, req.user?.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function mine(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await businessesService.listOwnerBusinesses(req.user!.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await businessesService.createBusiness(req.user!.id, req.user!.role, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await businessesService.updateBusiness(
      req.params.id!,
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function uploadPhoto(req: Request, res: Response, next: NextFunction) {
  try {
    const fileUrl = req.file ? `/uploads/${req.file.filename}` : req.body?.url;
    if (!fileUrl || typeof fileUrl !== 'string') {
      throw new BadRequestError('Provide an uploaded image file or a valid image URL');
    }

    const photo = await businessesService.addBusinessPhoto(
      req.params.id!,
      req.user!.id,
      req.user!.role,
      {
        url: fileUrl,
        caption: typeof req.body?.caption === 'string' ? req.body.caption : undefined,
        isCover: req.body?.isCover === 'true' || req.body?.isCover === true,
      },
    );

    res.status(201).json({ success: true, data: photo });
  } catch (err) {
    next(err);
  }
}

export async function setCover(req: Request, res: Response, next: NextFunction) {
  try {
    await businessesService.setCoverPhoto(
      req.params.id!,
      req.params.photoId!,
      req.user!.id,
      req.user!.role,
    );
    res.json({ success: true, data: { message: 'Cover photo updated' } });
  } catch (err) {
    next(err);
  }
}

export async function removePhoto(req: Request, res: Response, next: NextFunction) {
  try {
    await businessesService.deleteBusinessPhoto(
      req.params.id!,
      req.params.photoId!,
      req.user!.id,
      req.user!.role,
    );
    res.json({ success: true, data: { message: 'Photo deleted' } });
  } catch (err) {
    next(err);
  }
}

export async function updateHours(req: Request, res: Response, next: NextFunction) {
  try {
    const hours = await businessesService.updateOpeningHours(
      req.params.id!,
      req.user!.id,
      req.user!.role,
      req.body.openingHours,
    );
    res.json({ success: true, data: hours });
  } catch (err) {
    next(err);
  }
}

export async function createAvailabilityRule(req: Request, res: Response, next: NextFunction) {
  try {
    const rule = await businessesService.createAvailabilitySlotRule(
      req.params.id!,
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.status(201).json({ success: true, data: rule });
  } catch (err) {
    next(err);
  }
}

export async function deleteAvailabilityRule(req: Request, res: Response, next: NextFunction) {
  try {
    await businessesService.deleteAvailabilitySlotRule(
      req.params.id!,
      req.params.ruleId!,
      req.user!.id,
      req.user!.role,
    );
    res.json({ success: true, data: { message: 'Availability rule removed' } });
  } catch (err) {
    next(err);
  }
}

export async function addService(req: Request, res: Response, next: NextFunction) {
  try {
    const service = await businessesService.createService(
      req.params.id!,
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.status(201).json({ success: true, data: service });
  } catch (err) {
    next(err);
  }
}

export async function updateService(req: Request, res: Response, next: Response extends never ? never : NextFunction) {
  try {
    const service = await businessesService.updateService(
      req.params.id!,
      req.params.serviceId!,
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.json({ success: true, data: service });
  } catch (err) {
    next(err);
  }
}

export async function deleteService(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await businessesService.deleteService(
      req.params.id!,
      req.params.serviceId!,
      req.user!.id,
      req.user!.role,
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function geocode(req: Request, res: Response, next: NextFunction) {
  try {
    const address = typeof req.query.address === 'string' ? req.query.address : '';
    const data = await businessesService.geocodeAddress(address);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
