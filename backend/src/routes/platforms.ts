import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

export const platformsRouter = Router();

platformsRouter.get('/', async (_req, res, next) => {
  try {
    const platforms = await prisma.platform.findMany({
      orderBy: { etaMinutes: 'asc' },
    });
    res.json({
      isSampleData: true,
      notice:
        'Sample pricing and platform fee data for demonstration. Live merchant APIs are not connected.',
      platforms,
    });
  } catch (err) {
    next(err);
  }
});
