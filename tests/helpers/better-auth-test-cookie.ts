import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";

/**
 * Menerbitkan cookie sesi Better Auth asli (`better-auth.session_token=...`)
 * bertanda tangan HMAC di PostgreSQL untuk keperluan uji integrasi Vitest.
 */
export async function signInTestUserCookie(
  userId: string,
  email: string,
  password: string
): Promise<string> {
  const existingAccount = await prisma.account.findFirst({
    where: { userId, providerId: "credential" },
  });

  if (!existingAccount) {
    const hash = await bcrypt.hash(password, 4);
    await prisma.account.create({
      data: {
        id: `acc-cred-${userId}`,
        accountId: userId,
        providerId: "credential",
        userId,
        password: hash,
      },
    });
  }

  const res = await auth.api.signInEmail({
    body: { email, password },
    asResponse: true,
  });

  const setCookie = res.headers.get("set-cookie") || "";
  const cookiePair = setCookie.split(";")[0];

  if (!res.ok || !cookiePair.startsWith("better-auth.session_token=")) {
    throw new Error(
      `Gagal menerbitkan cookie sesi Better Auth untuk ${email} (HTTP ${res.status}).`
    );
  }

  return cookiePair;
}

export async function signOutTestCookie(cookiePair: string): Promise<void> {
  if (!cookiePair) return;
  await auth.api
    .signOut({
      headers: new Headers({ cookie: cookiePair }),
    })
    .catch(() => {});
}
