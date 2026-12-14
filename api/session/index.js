'use strict';

const { getConfig, jsonResponse, verifySession } = require('../_lib/auth');

module.exports = async function (context, req) {
  const cfg = getConfig();
  if (!cfg) {
    context.res = jsonResponse(401, { authenticated: false });
    return;
  }
  if (verifySession(req, cfg.secret)) {
    context.res = jsonResponse(200, { authenticated: true });
    return;
  }
  context.res = jsonResponse(401, { authenticated: false });
};
