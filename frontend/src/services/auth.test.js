import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  authApi,
  serviceApi,
  orderApi,
  settingsApi,
  apiRequest,
  mapUser,
  saveToken,
  getToken,
  clearToken
} from './auth.js';

const storage = new Map();
globalThis.sessionStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key)
};
globalThis.window = new EventTarget();

test('login sends credentials to API and preserves server errors', async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/auth/login');
    assert.deepEqual(JSON.parse(options.body), { email: 'a@example.com', password: 'wrong' });
    assert.equal(options.headers.Authorization, undefined);
    return new Response(JSON.stringify({ detail: 'Credenciais inválidas' }), { status: 401 });
  };
  await assert.rejects(authApi.login({ email: 'a@example.com', password: 'wrong' }), /Credenciais inválidas/);
});

test('session restoration sends cookies and 401 clears the CSRF session value', async () => {
  saveToken('test-token', 60);
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.headers.Authorization, undefined);
    assert.equal(options.credentials, 'include');
    return new Response('{}', { status: 401 });
  };
  let expired = false;
  window.addEventListener('auth:expired', () => { expired = true; }, { once: true });
  await assert.rejects(authApi.me());
  assert.equal(getToken(), null);
  assert.equal(expired, true);
});

test('maps all server roles and refuses unknown or disabled accounts', () => {
  for (const [role, expected] of Object.entries({ admin: 'ADMINISTRADOR', employee: 'RESPONSAVEL_GRAFICA', client: 'CLIENTE' })) {
    assert.equal(mapUser({ role, is_active: true }).role, expected);
  }
  assert.throws(() => mapUser({ role: 'unknown', is_active: true }));
  assert.throws(() => mapUser({ role: 'client', is_active: false }));
});

test('network failure gives actionable feedback; logout clears storage', async () => {
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  await assert.rejects(apiRequest('/auth/me'), /conectar à API/);
  saveToken('test-token', 60);
  clearToken();
  assert.equal(getToken(), null);
});

test('services, orders and settings return API data including empty arrays and reject on errors', async () => {
  globalThis.fetch = async (url) => {
    if (url === '/api/services' || url === '/api/orders') {
      return new Response(JSON.stringify([]), { status: 200 });
    }
    if (url === '/api/settings') {
      return new Response(JSON.stringify({ markupPercentage: 50, pixKey: 'chave@pix' }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };
  assert.deepEqual(await serviceApi.list(), []);
  assert.deepEqual(await orderApi.list(), []);
  assert.deepEqual(await settingsApi.get(), { markupPercentage: 50, pixKey: 'chave@pix' });

  globalThis.fetch = async () => new Response(JSON.stringify({ detail: 'Internal error' }), { status: 500 });
  await assert.rejects(serviceApi.list(), /Serviço indisponível/);
  await assert.rejects(orderApi.list(), /Serviço indisponível/);
  await assert.rejects(settingsApi.get(), /Serviço indisponível/);

  globalThis.fetch = async () => { throw new TypeError('offline'); };
  await assert.rejects(serviceApi.list(), /conectar à API/);
  await assert.rejects(orderApi.list(), /conectar à API/);
  await assert.rejects(settingsApi.get(), /conectar à API/);
});

test('mockData.js is removed and AppContext does not reference mockData', () => {
  const mockDataUrl = new URL('../data/mockData.js', import.meta.url);
  assert.equal(fs.existsSync(mockDataUrl), false);
  const appContextSource = fs.readFileSync(new URL('../context/AppContext.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(appContextSource, /mockData|INITIAL_(?:SERVICES|ORDERS|USERS|CLIENTS|SETTINGS)/);
});

function createMockDocument(initialCookie = '') {
  let cookieJar = initialCookie;
  return {
    get cookie() {
      return cookieJar;
    },
    set cookie(value) {
      if (String(value).includes('printpro_csrf=') && String(value).includes('Max-Age=0')) {
        cookieJar = cookieJar
          .split('; ')
          .filter(part => part && !part.startsWith('printpro_csrf='))
          .join('; ');
      } else {
        cookieJar = value;
      }
    }
  };
}

test('restores session in a new tab using CSRF cookie without triggering false expiry', async () => {
  const previousDocument = globalThis.document;
  storage.clear();
  globalThis.document = createMockDocument('printpro_csrf=tab-csrf-token');
  let expired = false;
  const onExpired = () => { expired = true; };
  window.addEventListener('auth:expired', onExpired);

  try {
    assert.equal(getToken(), 'tab-csrf-token');

    globalThis.fetch = async (url, options) => {
      if (url === '/api/auth/me') {
        assert.equal(options.credentials, 'include');
        return new Response(JSON.stringify({ id: 7, role: 'client', is_active: true }), { status: 200 });
      }
      assert.equal(url, '/api/orders');
      assert.equal(options.headers['X-CSRF-Token'], 'tab-csrf-token');
      return new Response(JSON.stringify({ id: 1, code: 'PRP-1', specs: {} }), { status: 201 });
    };

    const user = await authApi.me();
    assert.equal(user.id, 7);
    assert.equal(expired, false);
    assert.ok(Number(storage.get('printpro_token_expiry')) > Date.now());

    await orderApi.create({ serviceId: 1, specs: {} });
  } finally {
    window.removeEventListener('auth:expired', onExpired);
    clearToken();
    storage.clear();
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

test('authApi.me rejects and fires auth:expired when sessionStorage expiry is in the past', async () => {
  storage.clear();
  saveToken('active-csrf', 60);
  storage.set('printpro_token_expiry', String(Date.now() - 1000));
  let expired = false;
  const onExpired = () => { expired = true; };
  window.addEventListener('auth:expired', onExpired);

  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ id: 7, role: 'client', is_active: true }), { status: 200 });
    await assert.rejects(authApi.me(), /Sessão expirada/);
    assert.equal(getToken(), null);
    assert.equal(expired, true);
  } finally {
    window.removeEventListener('auth:expired', onExpired);
    clearToken();
    storage.clear();
  }
});

test('getToken prefers rotated document cookie and clearToken expires printpro_csrf cookie', () => {
  const previousDocument = globalThis.document;
  storage.clear();
  storage.set('printpro_csrf_token', 'stale-tab-token');
  globalThis.document = createMockDocument('other=1; printpro_csrf=rotated-cookie-token');

  try {
    assert.equal(getToken(), 'rotated-cookie-token');
    assert.equal(storage.get('printpro_csrf_token'), 'rotated-cookie-token');

    clearToken();
    assert.equal(globalThis.document.cookie, 'other=1');
    assert.equal(getToken(), null);
  } finally {
    storage.clear();
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});
