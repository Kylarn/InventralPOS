import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { INVITATION_TTL_MS, PASSWORD_RESET_TTL_MS, SESSION_TTL_MS } from "@shared/const";
import { getDb } from "../db";
import { ENV } from "../_core/env";
import { createOpaqueToken, hashIdentifier, hashPassword, hashToken, verifyPassword } from "../_core/password";
import {
  authSessions,
  branches,
  businesses,
  businessMemberships,
  invitations,
  loginAttempts,
  passwordCredentials,
  passwordResetTokens,
  userIdentities,
  users,
} from "../../drizzle/schema";
import { getTenantContext, seedBusinessDefaults } from "./tenancy";

type RegisterBusinessInput = {
  businessName: string;
  branchName: string;
  ownerName: string;
  email: string;
  password: string;
};

type LoginInput = {
  email: string;
  password: string;
};

type RequestPasswordResetInput = {
  email: string;
};

type ResetPasswordInput = {
  token: string;
  password: string;
};

type AcceptInvitationInput = {
  token: string;
  name: string;
  password: string;
};

type SessionMeta = {
  ip?: string;
  userAgent?: string;
  deviceId?: number;
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
  return `${base || "business"}-${randomBytes(3).toString("hex")}`;
}

function fail(code: "UNAUTHORIZED" | "FORBIDDEN" | "CONFLICT" | "BAD_REQUEST" | "NOT_FOUND" | "TOO_MANY_REQUESTS", message: string): never {
  throw new TRPCError({ code, message });
}

async function createSession(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  userId: number,
  businessId: number | null,
  branchId: number | null,
  meta: SessionMeta
) {
  const token = createOpaqueToken();
  const csrfToken = createOpaqueToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(authSessions).values({
    userId,
    tokenHash: hashToken(token),
    businessId,
    branchId,
    deviceId: meta.deviceId ?? null,
    ipHash: meta.ip ? hashIdentifier(meta.ip) : null,
    userAgent: meta.userAgent?.slice(0, 320) ?? null,
    lastUsedAt: new Date(),
    expiresAt,
    revokedAt: null,
    createdAt: new Date(),
  });
  return { token, csrfToken, expiresAt };
}

async function recordLoginAttempt(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  identifier: string,
  ip: string | undefined,
  success: boolean,
  reason: string
) {
  await db.delete(loginAttempts).where(lt(loginAttempts.createdAt, new Date(Date.now() - 24 * 60 * 60_000)));
  await db.insert(loginAttempts).values({
    identifierHash: hashIdentifier(identifier),
    ipHash: ip ? hashIdentifier(ip) : null,
    success: success ? 1 : 0,
    reason,
    createdAt: new Date(),
  });
}

export async function registerBusiness(input: RegisterBusinessInput, meta: SessionMeta = {}) {
  const db = await getDb();
  if (!db) fail("BAD_REQUEST", "Database is not available");

  const email = normalizeEmail(input.email);
  const passwordHash = await hashPassword(input.password);
  const [existingIdentity] = await db
    .select({ id: userIdentities.id })
    .from(userIdentities)
    .where(and(eq(userIdentities.provider, "password"), eq(userIdentities.identifier, email)))
    .limit(1);
  if (existingIdentity) fail("CONFLICT", "An account already exists for this email");

  const result = await db.transaction(async tx => {
    const [insertedUser] = await tx.insert(users).values({
      openId: `local_${randomUUID()}`,
      name: input.ownerName.trim(),
      email,
      loginMethod: "password",
      role: "user",
      lastSignedIn: new Date(),
    });
    const userId = Number(insertedUser.insertId);

    await tx.insert(userIdentities).values({
      userId,
      provider: "password",
      identifier: email,
      createdAt: new Date(),
    });

    await tx.insert(passwordCredentials).values({
      userId,
      passwordHash,
      version: 1,
      updatedAt: new Date(),
    });

    const [insertedBusiness] = await tx.insert(businesses).values({
      name: input.businessName.trim(),
      slug: slugify(input.businessName),
      status: "active",
      industry: null,
      currency: "USD",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const businessId = Number(insertedBusiness.insertId);

    const [insertedBranch] = await tx.insert(branches).values({
      businessId,
      name: input.branchName.trim(),
      code: "MAIN",
      isDefault: 1,
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const branchId = Number(insertedBranch.insertId);

    await seedBusinessDefaults(tx, businessId);

    await tx.insert(businessMemberships).values({
      businessId,
      userId,
      roleKey: "owner",
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return { userId, businessId, branchId };
  });

  const session = await createSession(db, result.userId, result.businessId, result.branchId, meta);
  await recordLoginAttempt(db, email, meta.ip, true, "registered");

  return {
    user: {
      id: result.userId,
      name: input.ownerName.trim(),
      email,
    },
    businessId: result.businessId,
    branchId: result.branchId,
    ...session,
  };
}

export async function login(input: LoginInput, meta: SessionMeta = {}) {
  const db = await getDb();
  if (!db) fail("BAD_REQUEST", "Database is not available");

  const email = normalizeEmail(input.email);
  const identifierHash = hashIdentifier(email);
  const since = new Date(Date.now() - 15 * 60_000);
  const [rateRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(loginAttempts)
    .where(and(
      eq(loginAttempts.identifierHash, identifierHash),
      eq(loginAttempts.success, 0),
      sql`${loginAttempts.createdAt} >= ${since}`
    ));
  if (Number(rateRow?.count ?? 0) >= 10) {
    fail("TOO_MANY_REQUESTS", "Too many login attempts. Try again later.");
  }

  if (meta.ip) {
    const [ipRateRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(loginAttempts)
      .where(and(
        eq(loginAttempts.ipHash, hashIdentifier(meta.ip)),
        eq(loginAttempts.success, 0),
        sql`${loginAttempts.createdAt} >= ${since}`
      ));
    if (Number(ipRateRow?.count ?? 0) >= 30) {
      fail("TOO_MANY_REQUESTS", "Too many login attempts. Try again later.");
    }
  }

  const [identity] = await db
    .select()
    .from(userIdentities)
    .where(and(eq(userIdentities.provider, "password"), eq(userIdentities.identifier, email)))
    .limit(1);
  const [credential] = identity
    ? await db.select().from(passwordCredentials).where(eq(passwordCredentials.userId, identity.userId)).limit(1)
    : [undefined];

  if (!identity || !credential || !(await verifyPassword(input.password, credential.passwordHash))) {
    await recordLoginAttempt(db, email, meta.ip, false, "invalid_credentials");
    fail("UNAUTHORIZED", "Invalid email or password");
  }

  const [user] = await db.select().from(users).where(eq(users.id, identity.userId)).limit(1);
  if (!user) {
    await recordLoginAttempt(db, email, meta.ip, false, "missing_user");
    fail("UNAUTHORIZED", "Invalid email or password");
  }

  const tenant = await getTenantContext(user.id);
  if (!tenant.activeBusinessId) {
    fail("FORBIDDEN", "No active business membership");
  }

  const session = await createSession(
    db,
    user.id,
    tenant.activeBusinessId,
    tenant.activeBranchId,
    meta
  );
  await recordLoginAttempt(db, email, meta.ip, true, "login");

  return {
    user: {
      id: user.id,
      openId: user.openId,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    businessId: tenant.activeBusinessId,
    branchId: tenant.activeBranchId,
    ...session,
  };
}

export async function requestPasswordReset(input: RequestPasswordResetInput) {
  const db = await getDb();
  if (!db) fail("BAD_REQUEST", "Database is not available");
  const email = normalizeEmail(input.email);
  const [identity] = await db
    .select()
    .from(userIdentities)
    .where(and(eq(userIdentities.provider, "password"), eq(userIdentities.identifier, email)))
    .limit(1);
  if (!identity) return { accepted: true };

  const recentResets = await db
    .select({ count: sql<number>`count(*)` })
    .from(passwordResetTokens)
    .where(and(
      eq(passwordResetTokens.userId, identity.userId),
      sql`${passwordResetTokens.createdAt} >= ${new Date(Date.now() - 60 * 60_000)}`
    ));
  if (Number(recentResets[0]?.count ?? 0) >= 3) {
    fail("TOO_MANY_REQUESTS", "Too many password reset requests. Try again later.");
  }

  await db.update(passwordResetTokens)
    .set({ revokedAt: new Date() })
    .where(and(
      eq(passwordResetTokens.userId, identity.userId),
      isNull(passwordResetTokens.usedAt),
      isNull(passwordResetTokens.revokedAt)
    ));

  const token = createOpaqueToken();
  await db.insert(passwordResetTokens).values({
    userId: identity.userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    usedAt: null,
    revokedAt: null,
    createdAt: new Date(),
  });
  if (ENV.exposeLocalAuthTokens) return { accepted: true, token };
  return { accepted: true };
}

export async function resetPassword(input: ResetPasswordInput) {
  const db = await getDb();
  if (!db) fail("BAD_REQUEST", "Database is not available");
  const tokenHash = hashToken(input.token);
  const [resetToken] = await db
    .select()
    .from(passwordResetTokens)
    .where(and(
      eq(passwordResetTokens.tokenHash, tokenHash),
      isNull(passwordResetTokens.usedAt),
      isNull(passwordResetTokens.revokedAt)
    ))
    .limit(1);
  if (!resetToken || resetToken.expiresAt.getTime() <= Date.now()) {
    fail("BAD_REQUEST", "Invalid or expired password reset token");
  }

  const passwordHash = await hashPassword(input.password);
  await db.transaction(async tx => {
    await tx.update(passwordCredentials)
      .set({ passwordHash, version: sql`${passwordCredentials.version} + 1`, updatedAt: new Date() })
      .where(eq(passwordCredentials.userId, resetToken.userId));
    await tx.update(authSessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(authSessions.userId, resetToken.userId), isNull(authSessions.revokedAt)));
    await tx.update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, resetToken.id));
    await tx.update(passwordResetTokens)
      .set({ revokedAt: new Date() })
      .where(and(
        eq(passwordResetTokens.userId, resetToken.userId),
        isNull(passwordResetTokens.usedAt),
        isNull(passwordResetTokens.revokedAt)
      ));
  });
  return { success: true };
}

export async function acceptInvitation(input: AcceptInvitationInput, meta: SessionMeta = {}) {
  const db = await getDb();
  if (!db) fail("BAD_REQUEST", "Database is not available");
  const tokenHash = hashToken(input.token);
  const [invitation] = await db
    .select()
    .from(invitations)
    .where(and(
      eq(invitations.tokenHash, tokenHash),
      eq(invitations.status, "pending")
    ))
    .limit(1);
  if (!invitation || invitation.expiresAt.getTime() <= Date.now()) {
    fail("BAD_REQUEST", "Invalid or expired invitation");
  }

  const email = normalizeEmail(invitation.email);
  const passwordHash = await hashPassword(input.password);
  const result = await db.transaction(async tx => {
    let userId: number;
    const [identity] = await tx
      .select()
      .from(userIdentities)
      .where(and(eq(userIdentities.provider, "password"), eq(userIdentities.identifier, email)))
      .limit(1);

    if (identity) {
      userId = identity.userId;
      await tx.update(passwordCredentials)
        .set({ passwordHash, version: sql`${passwordCredentials.version} + 1`, updatedAt: new Date() })
        .where(eq(passwordCredentials.userId, userId));
    } else {
      const [insertedUser] = await tx.insert(users).values({
        openId: `local_${randomUUID()}`,
        name: input.name.trim(),
        email,
        loginMethod: "password",
        role: "user",
        lastSignedIn: new Date(),
      });
      userId = Number(insertedUser.insertId);
      await tx.insert(userIdentities).values({
        userId,
        provider: "password",
        identifier: email,
        createdAt: new Date(),
      });
      await tx.insert(passwordCredentials).values({
        userId,
        passwordHash,
        version: 1,
        updatedAt: new Date(),
      });
    }

    await tx.insert(businessMemberships).values({
      businessId: invitation.businessId,
      userId,
      roleKey: invitation.roleKey,
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    }).onDuplicateKeyUpdate({ set: { roleKey: invitation.roleKey, status: "active" } });

    await tx.update(invitations)
      .set({ status: "accepted", acceptedAt: new Date() })
      .where(eq(invitations.id, invitation.id));

    return { userId };
  });

  const session = await createSession(db, result.userId, invitation.businessId, null, meta);
  return {
    user: { id: result.userId, email, name: input.name.trim() },
    businessId: invitation.businessId,
    ...session,
  };
}

export async function createInvitation(
  businessId: number,
  email: string,
  roleKey: string,
  invitedBy: number
) {
  const db = await getDb();
  if (!db) fail("BAD_REQUEST", "Database is not available");
  const token = createOpaqueToken();
  await db.insert(invitations).values({
    businessId,
    email: normalizeEmail(email),
    roleKey,
    tokenHash: hashToken(token),
    status: "pending",
    invitedBy,
    expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
    createdAt: new Date(),
  });
  return { token };
}
