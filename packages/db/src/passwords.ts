import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Database } from "./client";
import { passwords, sessions, users } from "./schema";
import { createUserWithWorkspace } from "./users";

const KEY_BYTES = 64;
const SESSION_DAYS = 30;
/** Among the settings OWASP recommends. One hash uses 32 MB of memory. */
const COST = { N: 2 ** 15, r: 8, p: 3 };

function derive(
  password: string,
  salt: Buffer,
  { N, r, p }: Required<Pick<ScryptOptions, "N" | "r" | "p">>,
) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password.normalize("NFKC"),
      salt,
      KEY_BYTES,
      { N, r, p, maxmem: 256 * N * r },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
}

/** The settings are stored with each hash, so they can be raised later without breaking old ones. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64"), key.toString("base64")].join(
    "$",
  );
}

export async function verifyPassword(password: string, stored: string) {
  const [, N, r, p, salt, key] = stored.split("$");
  const expected = Buffer.from(key ?? "", "base64");
  if (!salt || expected.length !== KEY_BYTES) return false;
  const cost = { N: Number(N), r: Number(r), p: Number(p) };
  return timingSafeEqual(await derive(password, Buffer.from(salt, "base64"), cost), expected);
}

let decoy: Promise<string> | undefined;

/** The account, or null when the email or the password is wrong. */
export async function checkPassword(db: Database, email: string, password: string) {
  const [found] = await db
    .select({ id: users.id, emailVerified: users.emailVerified, hash: passwords.hash })
    .from(users)
    .innerJoin(passwords, eq(passwords.userId, users.id))
    .where(eq(users.email, email));
  // Unknown emails take as long as wrong passwords, so the time does not tell them apart.
  const correct = await verifyPassword(
    password,
    found?.hash ?? (await (decoy ??= hashPassword(randomBytes(16).toString("hex")))),
  );
  return found && correct ? { id: found.id, verified: Boolean(found.emailVerified) } : null;
}

const findUser = async (db: Database, email: string) =>
  (await db.select({ id: users.id }).from(users).where(eq(users.email, email)))[0];

/** Creates an account with its workspace. Null when the email is already in use. */
export async function signUp(db: Database, email: string, password: string) {
  if (await findUser(db, email)) return null;
  const hash = await hashPassword(password);
  try {
    return await db.transaction(async (tx) => {
      const { id } = await createUserWithWorkspace(tx, { email });
      await tx.insert(passwords).values({ userId: id, hash });
      return id;
    });
  } catch (error) {
    // Someone else took the address between the check and here.
    if (await findUser(db, email)) return null;
    throw error;
  }
}

/**
 * Sets a password for whoever owns the address, as shown by an emailed code or by the operator. It
 * creates the account if there is none, confirms the address, and signs out every device.
 */
export async function setPassword(db: Database, email: string, password: string) {
  const hash = await hashPassword(password);
  return db.transaction(async (tx) => {
    const { id } = (await findUser(tx, email)) ?? (await createUserWithWorkspace(tx, { email }));
    await tx.update(users).set({ emailVerified: new Date() }).where(eq(users.id, id));
    await tx
      .insert(passwords)
      .values({ userId: id, hash })
      .onConflictDoUpdate({ target: passwords.userId, set: { hash } });
    await tx.delete(sessions).where(eq(sessions.userId, id));
    return id;
  });
}

/** Starts a session that Auth.js then reads like its own. */
export async function createSession(db: Database, userId: string) {
  const session = {
    userId,
    sessionToken: randomBytes(32).toString("base64url"),
    expires: new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000),
  };
  await db.insert(sessions).values(session);
  return session;
}
