import { compare, hash } from "bcryptjs";
import { db } from "@/lib/db";
import { credentialsSchema } from "@/lib/schemas";

export const BCRYPT_COST = 12;

export type VerifiedUser = {
  id: string;
  email: string;
  name: string;
  role: "SITE_VISITOR" | "ADMIN";
};

export async function verifyCredentials(
  input: unknown,
): Promise<VerifiedUser | null> {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) return null;

  const user = await db.user.findUnique({
    where: { email: parsed.data.email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      passwordHash: true,
    },
  });
  if (!user || !user.isActive) return null;

  const passwordMatches = await compare(parsed.data.password, user.passwordHash);
  if (!passwordMatches) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

export function hashPassword(password: string): Promise<string> {
  return hash(password, BCRYPT_COST);
}
