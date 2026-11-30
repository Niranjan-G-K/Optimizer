import { Router } from 'express';
import { runCartOptimization } from '../services/optimizerClient.js';
import { resolveSessionContext } from '../utils/session.js';

export const optimizeRouter = Router();

optimizeRouter.post('/', async (req, res, next) => {
  try {
    const { sessionId } = resolveSessionContext(req);
    const result = await runCartOptimization(sessionId);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
