const DEFAULT_BASE_URL = 'http://localhost:3001';

const REQUIRED_VARIABLES = [
  { key: 'baseUrl', value: DEFAULT_BASE_URL, type: 'string' },
  { key: 'token', value: '', type: 'string' },
  { key: 'sessionId', value: '', type: 'string' },
];

function ensureVariables(collection) {
  const existing = Array.isArray(collection.variable) ? collection.variable : [];
  const byKey = new Map();

  for (const variable of existing) {
    if (variable && variable.key) {
      byKey.set(variable.key, { ...variable });
    }
  }

  for (const required of REQUIRED_VARIABLES) {
    if (!byKey.has(required.key)) {
      byKey.set(required.key, { ...required });
    } else if (required.key === 'baseUrl' && !byKey.get('baseUrl').value) {
      byKey.set('baseUrl', { ...byKey.get('baseUrl'), value: DEFAULT_BASE_URL });
    }
  }

  collection.variable = Array.from(byKey.values());
}

function rewriteRawUrl(raw) {
  if (raw.startsWith('{{baseUrl}}')) {
    return raw;
  }
  if (/^https?:\/\/[^/]+/i.test(raw)) {
    return raw.replace(/^https?:\/\/[^/]+/i, '{{baseUrl}}');
  }
  if (raw.startsWith('/')) {
    return `{{baseUrl}}${raw}`;
  }
  return `{{baseUrl}}/${raw}`;
}

function normalizeUrl(url) {
  if (!url) return url;

  if (typeof url === 'string') {
    return rewriteRawUrl(url);
  }

  const normalized = { ...url };
  normalized.host = ['{{baseUrl}}'];
  delete normalized.protocol;
  delete normalized.port;

  if (typeof normalized.raw === 'string') {
    normalized.raw = rewriteRawUrl(normalized.raw);
  } else if (Array.isArray(normalized.path)) {
    const pathStr = normalized.path.filter(Boolean).join('/');
    const queryParts = (Array.isArray(normalized.query) ? normalized.query : [])
      .filter((q) => q && !q.disabled && q.key)
      .map((q) => `${q.key}=${q.value ?? ''}`);
    const querySuffix = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
    normalized.raw = `{{baseUrl}}/${pathStr}${querySuffix}`;
  }

  return normalized;
}

const HTTP_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace']);

const TOKEN_ISSUING_ENDPOINTS = new Set(['POST /api/auth/login', 'POST /api/auth/register']);

const SAVE_TOKEN_TEST_SCRIPT = [
  'if (pm.response.code >= 200 && pm.response.code < 300) {',
  '  const json = pm.response.json();',
  '  if (json && json.data && json.data.token) {',
  "    pm.collectionVariables.set('token', json.data.token);",
  '  }',
  '}',
];

function attachSaveTokenScript(entry) {
  const events = Array.isArray(entry.event) ? entry.event.filter((e) => e && e.listen !== 'test') : [];
  events.push({
    listen: 'test',
    script: {
      type: 'text/javascript',
      exec: [...SAVE_TOKEN_TEST_SCRIPT],
    },
  });
  entry.event = events;
}

function ensureSessionIdHeader(request) {
  const headers = Array.isArray(request.header) ? [...request.header] : [];
  const sessionHeader = { key: 'X-Session-Id', value: '{{sessionId}}', type: 'text' };
  const existingIndex = headers.findIndex(
    (h) => h && typeof h.key === 'string' && h.key.toLowerCase() === 'x-session-id'
  );

  if (existingIndex >= 0) {
    headers[existingIndex] = sessionHeader;
  } else {
    headers.push(sessionHeader);
  }

  request.header = headers;
}

function isCartRequest(normalizedPath, meta) {
  if (normalizedPath === '/api/cart' || normalizedPath.startsWith('/api/cart/')) {
    return true;
  }
  return Boolean(meta && meta.hasSessionIdSecurity);
}

function normalizePathSegment(segment) {
  if (/^\{.+\}$/.test(segment) || /^:.+$/.test(segment)) {
    return '{}';
  }
  return segment;
}

function normalizePath(rawPath) {
  const segments = String(rawPath || '')
    .split(/[?#]/)[0]
    .split('/')
    .filter(Boolean)
    .map(normalizePathSegment);
  return '/' + segments.join('/');
}

function buildOperationIndex(openapiSpec) {
  const index = new Map();
  const paths = (openapiSpec && openapiSpec.paths) || {};
  const globalSecurity = openapiSpec && openapiSpec.security;

  for (const [openApiPath, pathItem] of Object.entries(paths)) {
    if (!pathItem || typeof pathItem !== 'object') continue;
    const normalizedPath = normalizePath(openApiPath);

    for (const [method, operation] of Object.entries(pathItem)) {
      const lowerMethod = method.toLowerCase();
      if (!HTTP_METHODS.has(lowerMethod) || !operation || typeof operation !== 'object') {
        continue;
      }
      const effectiveSecurity =
        operation.security !== undefined ? operation.security : globalSecurity;
      const hasSecurity =
        Array.isArray(effectiveSecurity) &&
        effectiveSecurity.some((item) => item && Object.keys(item).length > 0);
      const hasSessionIdSecurity =
        Array.isArray(effectiveSecurity) &&
        effectiveSecurity.some((item) => item && Object.prototype.hasOwnProperty.call(item, 'sessionId'));

      index.set(`${lowerMethod.toUpperCase()} ${normalizedPath}`, {
        operation,
        hasSecurity,
        hasSessionIdSecurity,
      });
    }
  }

  return index;
}

function extractRequestPath(url) {
  if (!url) return '/';
  if (typeof url === 'string') {
    const withoutOrigin = url.replace(/^(?:\{\{baseUrl\}\}|https?:\/\/[^/]+)/i, '');
    return normalizePath(withoutOrigin);
  }
  if (Array.isArray(url.path)) {
    return normalizePath(url.path.join('/'));
  }
  if (typeof url.raw === 'string') {
    const withoutOrigin = url.raw.replace(/^(?:\{\{baseUrl\}\}|https?:\/\/[^/]+)/i, '');
    return normalizePath(withoutOrigin);
  }
  return '/';
}

function walkItems(items, visitor) {
  if (!Array.isArray(items)) return;
  for (const entry of items) {
    if (Array.isArray(entry.item)) {
      walkItems(entry.item, visitor);
    } else if (entry.request) {
      visitor(entry);
    }
  }
}

function postprocessCollection(collection, openapiSpec = {}) {
  const result = JSON.parse(JSON.stringify(collection));
  const operationIndex = buildOperationIndex(openapiSpec);

  ensureVariables(result);

  result.auth = {
    type: 'bearer',
    bearer: [{ key: 'token', value: '{{token}}', type: 'string' }],
  };

  walkItems(result.item, (entry) => {
    const req = entry.request;
    req.url = normalizeUrl(req.url);

    const method = String(req.method || 'GET').toUpperCase();
    const normalizedPath = extractRequestPath(req.url);
    const endpointKey = `${method} ${normalizedPath}`;
    const meta = operationIndex.get(endpointKey);

    if (meta && !meta.hasSecurity) {
      req.auth = { type: 'noauth' };
    } else if (meta && meta.hasSecurity) {
      delete req.auth;
    }

    if (TOKEN_ISSUING_ENDPOINTS.has(endpointKey)) {
      attachSaveTokenScript(entry);
    }

    if (isCartRequest(normalizedPath, meta)) {
      ensureSessionIdHeader(req);
    }
  });

  return result;
}

module.exports = {
  postprocessCollection,
  DEFAULT_BASE_URL,
};
