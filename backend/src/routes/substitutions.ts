import { Router } from 'express';
import { getCartSubstitutions } from '../services/substitutionClient.js';
import { resolveSessionContext } from '../utils/session.js';

export const substitutionsRouter = Router();

substitutionsRouter.post('/', async (req, res, next) => {
  try {
    const { sessionId } = resolveSessionContext(req);
    const result = await getCartSubstitutions(sessionId);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
