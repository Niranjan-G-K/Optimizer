import { Router } from 'express';
import { z } from 'zod';
import { generateCopilotCartPlan } from '../services/substitutionClient.js';

export const copilotRouter = Router();

const copilotSchema = z.object({
  prompt: z.string().trim().min(2, 'Please describe a meal or grocery list').max(400),
  budget: z.number().positive().max(100000).optional(),
});

copilotRouter.post('/plan', async (req, res, next) => {
  try {
    const parsed = copilotSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid AI Copilot request',
        details: parsed.error.flatten(),
      });
      return;
    }
    const result = await generateCopilotCartPlan(
      parsed.data.prompt,
      parsed.data.budget,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});
