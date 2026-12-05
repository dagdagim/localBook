import { Router } from 'express';
import { prisma } from '../../config/database.js';

export const categoriesRouter = Router();

categoriesRouter.get('/', async (_req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true, parentId: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        children: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        },
        _count: {
          select: {
            businesses: { where: { status: 'APPROVED' } },
          },
        },
      },
    });
    res.json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
});
