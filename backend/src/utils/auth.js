import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"
import User from "../models/User.js"

const SALT_ROUNDS = 12
const COOKIE_NAME = "token"
// "Keep me signed in" ticked: the cookie lasts REMEMBER_DAYS.
// Unticked: a browser-session cookie (gone when the browser closes), and the
// token itself expires after SESSION_HOURS in case the browser restores it.
const REMEMBER_DAYS = 30
const SESSION_HOURS = 24

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Same rule as the sign-up page (frontend/src/utils/validation.js): at least
// 3 of 4 — length >= 8, mixed case, a number, a symbol.
export function passwordIsStrong(pw) {
    if (typeof pw !== "string" || pw.length > 72) return false // bcrypt only uses the first 72 bytes
    const checks = [pw.length >= 8, /[a-z]/.test(pw) && /[A-Z]/.test(pw), /\d/.test(pw), /[^A-Za-z0-9]/.test(pw)]
    return checks.filter(Boolean).length >= 3
}

export const hashPassword = (pw) => bcrypt.hash(pw, SALT_ROUNDS)
export const checkPassword = (pw, hash) => bcrypt.compare(pw, hash)

// Log in = put a signed token (holding the user id) in an httpOnly cookie.
// httpOnly means page JavaScript can't read it, so an XSS bug can't steal it.
// ver = the user's tokenVersion right now. Raising tokenVersion (password
// change / reset) makes every older token stop working.
// rem = whether "Keep me signed in" was ticked, so a new cookie (after a
// password change) keeps the same lifetime.
export function setAuthCookie(res, user, remember = true) {
    const token = jwt.sign({ sub: String(user._id), ver: user.tokenVersion, rem: remember }, process.env.JWT_SECRET, {
        expiresIn: remember ? `${REMEMBER_DAYS}d` : `${SESSION_HOURS}h`,
    })
    res.cookie(COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production", // https only when deployed
        // no maxAge = session cookie, deleted when the browser closes
        ...(remember ? { maxAge: REMEMBER_DAYS * 24 * 60 * 60 * 1000 } : {}),
    })
}

// Whether the current login was "Keep me signed in" (true for older tokens)
export function rememberFromRequest(req) {
    const payload = jwt.decode(req.cookies?.[COOKIE_NAME] ?? "")
    return payload?.rem ?? true
}

export function clearAuthCookie(res) {
    res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" })
}

// The logged-in user, or null if the cookie is missing / expired / tampered
// with, or was issued before the user's last password change
export async function userFromRequest(req) {
    const token = req.cookies?.[COOKIE_NAME]
    if (!token) return null
    let payload
    try {
        payload = jwt.verify(token, process.env.JWT_SECRET)
    } catch {
        return null
    }
    const user = await User.findById(payload.sub)
    // Tokens from before tokenVersion existed have no ver: count them as 0
    if (!user || (payload.ver ?? 0) !== user.tokenVersion) return null
    return user
}
