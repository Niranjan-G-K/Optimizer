import { Router } from 'express';
import { z } from 'zod';
import { runCartOptimization } from '../services/optimizerClient.js';
import { resolveSessionContext } from '../utils/session.js';

export const optimizeRouter = Router();

const optimizeBodySchema = z
  .object({
    mode: z.enum(['cheapest', 'express', 'eco']).optional(),
  })
  .optional();

optimizeRouter.post('/', async (req, res, next) => {
  try {
    const parsed = optimizeBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid optimization mode', details: parsed.error.flatten() });
      return;
    }
    const mode = parsed.data?.mode ?? 'cheapest';
    const { sessionId } = resolveSessionContext(req);
    const result = await runCartOptimization(sessionId, mode);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
