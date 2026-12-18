import crypto from "node:crypto";
import { config } from "./config.js";

function deriveKey(raw) {
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptSecret(plain) {
  if (!plain) return "";
  const str = String(plain);
  if (str.startsWith("enc:v1:") || str.startsWith("plain:v1:")) return str;
  if (!config.encryptionKey) {
    // Development fallback when ENCRYPTION_KEY is unset; clearly tagged so rotation works later
    return "plain:v1:" + Buffer.from(str, "utf8").toString("base64");
  }
  const key = deriveKey(config.encryptionKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(str, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(stored) {
  if (!stored) return "";
  const str = String(stored);
  if (str.startsWith("plain:v1:")) {
    return Buffer.from(str.slice("plain:v1:".length), "base64").toString("utf8");
  }
  if (str.startsWith("enc:v1:")) {
    if (!config.encryptionKey) return "";
    try {
      const [, , ivB64, tagB64, dataB64] = str.split(":");
      const key = deriveKey(config.encryptionKey);
      const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
      decipher.setAuthTag(Buffer.from(tagB64, "base64"));
      return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
    } catch {
      return "";
    }
  }
  return str;
}

export function maskSecret(plainOrStored) {
  const plain = decryptSecret(plainOrStored);
  if (!plain) return "";
  if (plain.length <= 8) return "••••••••";
  return `${plain.slice(0, 4)}••••••${plain.slice(-4)}`;
}

export function randomToken(prefix = "mira", bytes = 24) {
  return `${prefix}_${crypto.randomBytes(bytes).toString("hex")}`;
}

export function signWebhook(bodyString, secret) {
  if (!secret) return "";
  return "sha256=" + crypto.createHmac("sha256", secret).update(bodyString).digest("hex");
}

export function safeEqual(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createAdminSession(ttlSeconds = 60 * 60 * 24 * 7) {
  const payload = Buffer.from(
    JSON.stringify({ role: "admin", exp: Math.floor(Date.now() / 1000) + ttlSeconds })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", config.sessionSecret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAdminSession(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return false;
  const [payload, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", config.sessionSecret).update(payload).digest("base64url");
  if (!safeEqual(sig, expected)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return parsed.role === "admin" && parsed.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
