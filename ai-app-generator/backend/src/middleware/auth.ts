import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { AppError } from "../utils/errors";

export interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
  };
}

export function signToken(user: { id: string; email: string }) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new AppError(500, "JWT_SECRET_MISSING", "JWT secret is not configured.");
  return jwt.sign(user, secret, { expiresIn: "7d" });
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return next(new AppError(401, "UNAUTHORIZED", "Missing bearer token."));

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET ?? "") as { id: string; email: string };
    (req as AuthenticatedRequest).user = { id: decoded.id, email: decoded.email };
    next();
  } catch {
    next(new AppError(401, "UNAUTHORIZED", "Invalid or expired token."));
  }
}
