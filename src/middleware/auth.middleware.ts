import "../types/express";
import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { UserRole } from "../modules/auth/auth.types";
import { AppError } from "../utils/AppError";

interface TokenPayload {
  id: number;
  role: UserRole;
}

function readToken(header: string | undefined): string | null {
  if (!header) {
    return null;
  }

  const value = header.trim();
  if (!value) {
    return null;
  }

  if (value.toLowerCase().startsWith("bearer ")) {
    const token = value.slice(7).trim();
    return token || null;
  }

  return value;
}

export function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  try {
    const token = readToken(req.headers.authorization);

    if (!token) {
      throw new AppError(401, "Authentication token is required");
    }

    const decoded = jwt.verify(token, env.jwtSecret);

    if (typeof decoded === "string" || !decoded || typeof decoded !== "object") {
      throw new AppError(401, "Invalid or expired token");
    }

    const payload = decoded as jwt.JwtPayload & Partial<TokenPayload>;
    const id = Number(payload.id);
    const role = payload.role;

    if (!Number.isInteger(id) || (role !== "attendee" && role !== "organizer")) {
      throw new AppError(401, "Invalid or expired token");
    }

    req.user = { id, role };
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }

    next(new AppError(401, "Invalid or expired token"));
  }
}

export function authorize(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, "Authentication token is required"));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(new AppError(403, "You do not have permission to perform this action"));
      return;
    }

    next();
  };
}
