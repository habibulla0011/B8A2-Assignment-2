import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import { toIso } from "../../utils/format";
import { createUser, findUserByEmail } from "./auth.repository";
import { PublicUser } from "./auth.types";
import { LoginInput, SignupInput } from "./auth.validation";

const SALT_ROUNDS = 10;

function toPublicUser(user: {
  id: number;
  name: string;
  email: string;
  role: PublicUser["role"];
  created_at: Date;
  updated_at: Date;
}): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    created_at: toIso(user.created_at),
    updated_at: toIso(user.updated_at),
  };
}

export async function signup(input: SignupInput): Promise<PublicUser> {
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new AppError(409, "Email already registered");
  }

  const hashedPassword = await bcrypt.hash(input.password, SALT_ROUNDS);

  try {
    const user = await createUser({
      name: input.name,
      email: input.email,
      password: hashedPassword,
      role: input.role ?? "attendee",
    });

    return toPublicUser(user);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new AppError(409, "Email already registered");
    }
    throw error;
  }
}

export async function login(input: LoginInput): Promise<{
  token: string;
  user: { id: number; name: string; email: string; role: PublicUser["role"] };
}> {
  const user = await findUserByEmail(input.email);

  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }

  const matched = await bcrypt.compare(input.password, user.password);
  if (!matched) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = jwt.sign(
    { id: user.id, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn } as jwt.SignOptions
  );

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}
