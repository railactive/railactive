'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { CONTACT_NOTICE, getConfig, jsonResponse, verifySession } = require('../_lib/auth');

const DATA_FILE = path.resolve(__dirname, '..', '_private', 'north_south_cycleway.json');

module.exports = async function (context, req) {
  const cfg = getConfig();
  if (!cfg || !verifySession(req, cfg.secret)) {
    context.res = jsonResponse(401, {
      error: `Authentication required. ${CONTACT_NOTICE}`
    });
    return;
  }

  if (!fs.existsSync(DATA_FILE)) {
    context.res = jsonResponse(404, { error: 'Production dataset not found' });
    return;
  }

  const content = fs.readFileSync(DATA_FILE, 'utf8');
  context.res = {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store, no-cache, must-revalidate'
    },
    body: content
  };
};
