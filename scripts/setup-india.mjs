#!/usr/bin/env node
// Interactive/one-shot India .env generator: npm run setup
import crypto from "node:crypto";
import fs from "node:fs";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const rl = readline.createInterface({ input, output });
const hex = (n) => crypto.randomBytes(n).toString("hex");

console.log("\n=== Mira Health AI (India) — Live Setup ===\n");
const domain = ((await rl.question("1. Live HTTPS URL (e.g. https://mira.up.railway.app or https://app.yourclinicai.in): ")) || "https://app.yourclinicai.in").trim().replace(/\/+$/, "");
const adminPass = ((await rl.question("2. Admin password for /app (leave blank to auto-generate): ")) || `Mira-${hex(5).toUpperCase()}`).trim();
const bolnaKey = (await rl.question("3. Bolna AI API key (from platform.bolna.ai, or press Enter to add later): ")).trim();
const telephony = ((await rl.question("4. Bolna telephony [plivo/exotel] (default: plivo): ")) || "plivo").trim();
rl.close();

const sessionSecret = `sess_${hex(24)}`;
const encryptionKey = `enc_${hex(24)}`;

const env = `PORT=3000
NODE_ENV=production
TZ=Asia/Kolkata
DB_PATH=./data/mira.db
PUBLIC_BASE_URL=${domain}

ADMIN_PASSWORD=${adminPass}
SESSION_SECRET=${sessionSecret}
ENCRYPTION_KEY=${encryptionKey}

BOLNA_API_KEY=${bolnaKey}
BOLNA_TELEPHONY_PROVIDER=${telephony}
`;

fs.writeFileSync(".env", env, "utf8");
console.log("\n✓ Wrote .env successfully!");
console.log(`  Admin URL:      ${domain}/app`);
console.log(`  Admin password: ${adminPass}`);
console.log("\nPaste the same values into Railway / Render -> Variables if deploying to the cloud.\n");
