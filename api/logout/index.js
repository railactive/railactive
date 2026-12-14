'use strict';

const { buildCookieHeader, jsonResponse } = require('../_lib/auth');

module.exports = async function (context, req) {
  context.res = jsonResponse(
    200,
    { authenticated: false },
    { 'Set-Cookie': buildCookieHeader(req, '', 0) }
  );
};
