import type { Request } from 'express';

export function resolveSessionContext(req: Request): {
  sessionId: string;
  userId?: string;
} {
  if (req.user?.userId) {
    return {
      sessionId: `user-${req.user.userId}`,
      userId: req.user.userId,
    };
  }
  const header = req.header('x-session-id');
  if (header && /^[a-zA-Z0-9_-]{1,64}$/.test(header.trim())) {
    return { sessionId: header.trim() };
  }
  if (
    typeof req.query.sessionId === 'string' &&
    /^[a-zA-Z0-9_-]{1,64}$/.test(req.query.sessionId.trim())
  ) {
    return { sessionId: req.query.sessionId.trim() };
  }
  return { sessionId: 'default-cart' };
}
