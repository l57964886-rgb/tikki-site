#!/usr/bin/env node
/*
 * CherryTok Premium license issuer.
 *
 * Use it only on the seller's bot/site/server.  The private key must never be
 * embedded in the APK or exposed to the buyer.
 *
 * Binding modes:
 *   account (default) - lifetime license follows the TikTok account; works on
 *                       any device signed into that account.
 *   device            - lifetime license is tied to one phone.
 *   promo             - signed universal promo token. The code is a promo id,
 *                       not an account/device binding. Keep these private.
 *
 * CLI:
 *   node issue_license.js <binding-code|promo-id> [--mode account|device|promo] [--issued-at <unix-seconds>]
 *
 * Module:
 *   const { issueLicense } = require('./issue_license');
 *   const code = issueLicense('ABCD-EF01-2345-6789', { mode: 'account' });
 */
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const PRODUCT = "premium_cherry";
const TOKEN_VERSION = "v1";
const TOKEN_PREFIX = "CHP1";
const DEFAULT_KEY_FILE = path.join(__dirname, "private_key.pem");

function normalizeCode(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().toLowerCase().replace(/[-\s]/g, "");
}

function base64url(buffer) {
  return Buffer.from(buffer)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}


function loadPrivateKey(privateKeyFile) {
  if (privateKeyFile) {
    return fs.readFileSync(privateKeyFile, "utf8");
  }
  const b64 = String(process.env.CHERRY_PREMIUM_PRIVATE_KEY_B64 || "").trim();
  if (b64) {
    return Buffer.from(b64, "base64").toString("utf8");
  }
  const raw = String(process.env.CHERRY_PREMIUM_PRIVATE_KEY || "").trim();
  if (raw) {
    if (raw.indexOf("BEGIN") >= 0) {
      return raw.replace(/\\n/g, "\n");
    }
    return fs.readFileSync(raw, "utf8");
  }
  return fs.readFileSync(DEFAULT_KEY_FILE, "utf8");
}

function issueLicense(code, options, legacyPrivateKeyFile) {
  let mode = "account";
  let issuedAt;
  let privateKeyFile = legacyPrivateKeyFile;
  if (typeof options === "number") {
    issuedAt = options;
  } else if (options && typeof options === "object") {
    if (typeof options.mode === "string") {
      mode = options.mode.toLowerCase();
    }
    issuedAt = options.issuedAt;
    privateKeyFile = options.privateKeyFile || privateKeyFile;
  }
  if (mode !== "account" && mode !== "device" && mode !== "promo") {
    throw new Error("mode must be account, device or promo");
  }
  const normalized = normalizeCode(code);
  if (!/^[0-9a-f]{16}$/.test(normalized)) {
    throw new Error("binding code / promo id must contain exactly 16 hexadecimal characters");
  }
  const timestamp = Number.isFinite(Number(issuedAt))
    ? Math.floor(Number(issuedAt))
    : Math.floor(Date.now() / 1000);
  const payload = TOKEN_VERSION + "|" + PRODUCT + "|" + mode + "|" + normalized + "|" + timestamp;
  const privateKey = loadPrivateKey(privateKeyFile);
  const signature = crypto.sign("sha256", Buffer.from(payload, "utf8"), privateKey);

  return TOKEN_PREFIX + "." + base64url(payload) + "." + base64url(signature);
}

function issueAccountLicense(code, issuedAt, privateKeyFile) {
  return issueLicense(code, { mode: "account", issuedAt, privateKeyFile });
}

function issueDeviceLicense(code, issuedAt, privateKeyFile) {
  return issueLicense(code, { mode: "device", issuedAt, privateKeyFile });
}

function issuePromoLicense(promoId, issuedAt, privateKeyFile) {
  return issueLicense(promoId, { mode: "promo", issuedAt, privateKeyFile });
}

if (require.main === module) {
  const bindingCode = process.argv[2];
  if (!bindingCode) {
    console.error("Usage: node issue_license.js <code> [--mode account|device|promo] [--issued-at <unix>]");
    process.exit(2);
  }
  let mode = "account";
  let issuedAt;
  for (let i = 3; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg === "--mode" && process.argv[i + 1]) {
      mode = process.argv[++i].toLowerCase();
    } else if (arg === "--device") {
      mode = "device";
    } else if (arg === "--account") {
      mode = "account";
    } else if (arg === "--issued-at" && process.argv[i + 1]) {
      issuedAt = process.argv[++i];
    } else if (!Number.isNaN(Number(arg))) {
      issuedAt = arg;
    } else {
      console.error("Unknown argument: " + arg);
      process.exit(2);
    }
  }
  try {
    console.log(issueLicense(bindingCode, { mode, issuedAt }));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

module.exports = {
  issueLicense,
  issueAccountLicense,
  issueDeviceLicense,
  issuePromoLicense,
  normalizeCode,
  normalizeDeviceCode: normalizeCode
};
