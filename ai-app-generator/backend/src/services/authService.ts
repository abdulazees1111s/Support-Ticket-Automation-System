import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { signToken } from "../middleware/auth";
import { AppError } from "../utils/errors";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

export async function register(input: unknown) {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_CREDENTIALS", "Email and password are required.", parsed.error.flatten());

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) throw new AppError(409, "EMAIL_EXISTS", "A user with this email already exists.");

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const user = await prisma.user.create({ data: { email: parsed.data.email, passwordHash } });
  return { token: signToken(user), user: { id: user.id, email: user.email } };
}

export async function login(input: unknown) {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_CREDENTIALS", "Email and password are required.", parsed.error.flatten());

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    throw new AppError(401, "INVALID_LOGIN", "Invalid email or password.");
  }

  return { token: signToken(user), user: { id: user.id, email: user.email } };
}
