import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../src/types/workshop.js';

export interface AuthPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  tokenVersion: number;
}

export interface AuthedRequest extends Request {
  user?: AuthPayload;
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Brak uprawnień do wykonania tej operacji.' });
      return;
    }
    next();
  };
}
