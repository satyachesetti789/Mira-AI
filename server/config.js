import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, "..");

export const config = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || "development",
  region: "IN",
  currency: "INR",
  timezone: "Asia/Kolkata",
  dbPath: process.env.DB_PATH || path.join(ROOT_DIR, "data", "mira.db"),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || "").replace(/\/+$/, ""),
  adminPassword: process.env.ADMIN_PASSWORD || "",
  sessionSecret: process.env.SESSION_SECRET || "mira-dev-session-secret-change-me",
  encryptionKey: process.env.ENCRYPTION_KEY || "",
  defaultProvider: process.env.DEFAULT_PROVIDER || "mock",

  // Agency master credentials (India-first — shared across all clients unless a client uses BYO key)
  providers: {
    bolna: {
      apiKey: process.env.BOLNA_API_KEY || "",
      defaultAgentId: process.env.BOLNA_AGENT_ID || "",
      telephonyProvider: process.env.BOLNA_TELEPHONY_PROVIDER || "plivo", // plivo | exotel | twilio
    },
    vapi: {
      apiKey: process.env.VAPI_API_KEY || "",
      webhookSecret: process.env.VAPI_WEBHOOK_SECRET || "",
      defaultPhoneNumberId: process.env.VAPI_PHONE_NUMBER_ID || "",
    },
    retell: {
      apiKey: process.env.RETELL_API_KEY || "",
    },
    twilio: {
      accountSid: process.env.TWILIO_ACCOUNT_SID || "",
      authToken: process.env.TWILIO_AUTH_TOKEN || "",
      fromNumber: process.env.TWILIO_FROM_NUMBER || "",
    },
    msg91: {
      authKey: process.env.MSG91_AUTH_KEY || "",
      templateId: process.env.MSG91_TEMPLATE_ID || "",
      senderId: process.env.MSG91_SENDER_ID || "MIRAIA",
    },
    openai: {
      apiKey: process.env.OPENAI_API_KEY || "",
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    },
    calcom: {
      apiKey: process.env.CALCOM_API_KEY || "",
    },
  },
};

export function hasMasterKey(provider) {
  switch (provider) {
    case "mock":
      return true;
    case "bolna":
      return Boolean(config.providers.bolna.apiKey);
    case "vapi":
      return Boolean(config.providers.vapi.apiKey);
    case "retell":
      return Boolean(config.providers.retell.apiKey);
    case "twilio":
      return Boolean(config.providers.twilio.accountSid && config.providers.twilio.authToken);
    case "msg91":
      return Boolean(config.providers.msg91.authKey);
    case "calcom":
      return Boolean(config.providers.calcom.apiKey);
    case "openai":
      return Boolean(config.providers.openai.apiKey);
    default:
      return false;
  }
}

export function getPublicBaseUrl(req) {
  if (config.publicBaseUrl) return config.publicBaseUrl;
  if (!req) return `http://localhost:${config.port}`;
  const proto = (req.headers["x-forwarded-proto"] || req.protocol || "http").toString().split(",")[0].trim();
  const host = (req.headers["x-forwarded-host"] || req.headers.host || `localhost:${config.port}`).toString().split(",")[0].trim();
  return `${proto}://${host}`;
}
