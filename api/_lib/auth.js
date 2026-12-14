'use strict';

const crypto = require('node:crypto');

const COOKIE_NAME = 'railactive_session';
const DEFAULT_TTL_SECONDS = 86400;
const CONTACT_NOTICE = 'Contact Robin Lovelace if you have any issues accessing this site.';

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest();
}

function constantTimeEquals(a, b) {
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

function b64urlEncode(buf) {
  return Buffer.from(buf).toString('base64url');
}

function b64urlDecode(str) {
  return Buffer.from(str, 'base64url');
}

function getConfig() {
  const password = process.env.RAILACTIVE_PASS || '';
  const secret = process.env.SESSION_SECRET || '';
  const ttl = Number.parseInt(process.env.SESSION_TTL_SECONDS || String(DEFAULT_TTL_SECONDS), 10) || DEFAULT_TTL_SECONDS;
  if (!password || !secret) {
    return null;
  }
  return { password, secret, ttl };
}

function signSession(secret, ttl) {
  const payload = JSON.stringify({
    r: 'member',
    exp: Math.floor(Date.now() / 1000) + ttl
  });
  const payloadB64 = b64urlEncode(payload);
  const sig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

function parseCookies(headerValue) {
  const out = {};
  if (!headerValue) return out;
  for (const part of String(headerValue).split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = val;
  }
  return out;
}

function verifySession(req, secret) {
  const cookieHeader = req.headers?.cookie || req.headers?.Cookie || '';
  const token = parseCookies(cookieHeader)[COOKIE_NAME];
  if (!token || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  if (!constantTimeEquals(sigB64, expectedSig)) return false;
  try {
    const data = JSON.parse(b64urlDecode(payloadB64).toString('utf8'));
    return data && data.r === 'member' && typeof data.exp === 'number' && data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function isHttpsRequest(req) {
  const forwarded = req.headers?.['x-forwarded-proto'] || req.headers?.['X-Forwarded-Proto'] || '';
  if (forwarded) {
    return String(forwarded).split(',')[0].trim().toLowerCase() === 'https';
  }
  const host = String(req.headers?.host || '');
  return !host.startsWith('localhost') && !host.startsWith('127.0.0.1');
}

function buildCookieHeader(req, value, maxAge) {
  const parts = [
    `${COOKIE_NAME}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function jsonResponse(status, body, extraHeaders = {}) {
  return {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      ...extraHeaders
    },
    body: JSON.stringify(body)
  };
}

module.exports = {
  CONTACT_NOTICE,
  buildCookieHeader,
  constantTimeEquals,
  getConfig,
  jsonResponse,
  signSession,
  verifySession
};
