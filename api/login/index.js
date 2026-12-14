'use strict';

const {
  CONTACT_NOTICE,
  buildCookieHeader,
  constantTimeEquals,
  getConfig,
  jsonResponse,
  signSession
} = require('../_lib/auth');

function extractPassword(req) {
  if (req.body && typeof req.body === 'object' && typeof req.body.password === 'string') {
    return req.body.password.trim();
  }
  if (typeof req.rawBody === 'string' && req.rawBody.length > 0) {
    try {
      const parsed = JSON.parse(req.rawBody);
      if (parsed && typeof parsed.password === 'string') {
        return parsed.password.trim();
      }
    } catch {
      const params = new URLSearchParams(req.rawBody);
      const pw = params.get('password');
      if (typeof pw === 'string') return pw.trim();
    }
  }
  return '';
}

module.exports = async function (context, req) {
  const cfg = getConfig();
  if (!cfg) {
    context.res = jsonResponse(503, {
      authenticated: false,
      error: `Authentication is not configured. ${CONTACT_NOTICE}`
    });
    return;
  }

  const submitted = extractPassword(req);
  if (!submitted || !constantTimeEquals(submitted, cfg.password)) {
    context.res = jsonResponse(401, {
      authenticated: false,
      error: `Incorrect password. ${CONTACT_NOTICE}`
    });
    return;
  }

  const token = signSession(cfg.secret, cfg.ttl);
  context.res = jsonResponse(
    200,
    { authenticated: true },
    { 'Set-Cookie': buildCookieHeader(req, token, cfg.ttl) }
  );
};
