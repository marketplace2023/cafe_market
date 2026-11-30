import {
  createHash,
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
} from "node:crypto"
import { promisify } from "node:util"
import { getCookie, setCookie, deleteCookie } from "hono/cookie"
import { HTTPException } from "hono/http-exception"
import type { Context } from "hono"
import type { User } from "@workspace/shared"
import { query } from "./db/connection.js"
import { env } from "./env.js"
const scrypt = promisify(scryptCb)
export type AppEnv = {
  Variables: { user: User | null }
  Bindings: { netlify?: { clientIp: string; requestOrigin: string } }
}
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex")
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex")
  const hash = (await scrypt(password, salt, 64)) as Buffer
  return `${salt}:${hash.toString("hex")}`
}
export async function checkPassword(password: string, stored: string) {
  const [salt, key] = stored.split(":")
  const actual = (await scrypt(password, salt, 64)) as Buffer
  const expected = Buffer.from(key, "hex")
  return expected.length === actual.length && timingSafeEqual(actual, expected)
}
export async function session(c: Context<AppEnv>, id: string) {
  const token = randomBytes(32).toString("hex")
  await query(
    "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')",
    [digest(token), id]
  )
  setCookie(c, "cafe_session", token, {
    httpOnly: true,
    secure: env.production,
    sameSite: "Lax",
    path: "/",
    maxAge: 604800,
  })
  await query("DELETE FROM sessions WHERE expires_at<now()")
}
export async function loadSession(c: Context<AppEnv>): Promise<User | null> {
  const token = getCookie(c, "cafe_session")
  if (!token) return null
  const [u] = await query<User>(
    "SELECT u.id,u.name,u.email,u.phone,u.role,u.status,(u.email_verified_at IS NOT NULL) AS email_verified FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.status='activo'",
    [digest(token)]
  )
  return u || null
}
export async function logout(c: Context<AppEnv>) {
  const token = getCookie(c, "cafe_session")
  if (token)
    await query("DELETE FROM sessions WHERE token_hash=$1", [digest(token)])
  deleteCookie(c, "cafe_session", { path: "/", secure: env.production })
}
export function requireUser(c: Context<AppEnv>) {
  const user = c.get("user")
  if (!user)
    throw new HTTPException(401, { message: "Inicia sesión para continuar" })
  return user
}
export function producer(c: Context<AppEnv>) {
  const user = requireUser(c)
  if (user.role === "comprador")
    throw new HTTPException(403, {
      message: "Esta acción requiere una cuenta de productor o prestador",
    })
  return user
}
export function admin(c: Context<AppEnv>) {
  const user = requireUser(c)
  if (user.role !== "admin")
    throw new HTTPException(403, {
      message: "No tienes permisos de administración",
    })
  return user
}
