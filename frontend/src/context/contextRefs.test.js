import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getInitialView, serializeArtVersions, VALID_VIEWS } from './contextRefs.js';

test('getInitialView resolves valid hashes and falls back to home', () => {
  for (const view of VALID_VIEWS) {
    assert.equal(getInitialView(`#${view}`), view);
    assert.equal(getInitialView(view), view);
  }
  assert.equal(getInitialView(''), 'home');
  assert.equal(getInitialView('#'), 'home');
  assert.equal(getInitialView('#rota-inexistente'), 'home');
  assert.equal(getInitialView(undefined), 'home');
});

test('serializeArtVersions preserves persisted previewUrl and strips blob URLs', () => {
  const input = [
    { version: 1, filename: 'arte-v1.pdf', previewUrl: 'blob:http://localhost:5173/abc-123' },
    { version: 2, filename: 'arte-v2.png', previewUrl: 'https://cdn.example.com/arte-v2.png' },
    { version: 3, filename: 'arte-v3.pdf' }
  ];
  const output = serializeArtVersions(input);

  assert.deepEqual(output, [
    { version: 1, filename: 'arte-v1.pdf' },
    { version: 2, filename: 'arte-v2.png', previewUrl: 'https://cdn.example.com/arte-v2.png' },
    { version: 3, filename: 'arte-v3.pdf' }
  ]);
});

test('modular context providers exist and contain no mockData references', () => {
  const expectedFiles = [
    'ToastContext.jsx',
    'NavigationContext.jsx',
    'AuthContext.jsx',
    'CatalogContext.jsx',
    'OrderContext.jsx',
    'AdminContext.jsx',
    'AppContext.jsx',
    'useApp.js',
    'contextRefs.js'
  ];

  for (const file of expectedFiles) {
    const fileUrl = new URL(`./${file}`, import.meta.url);
    assert.equal(fs.existsSync(fileUrl), true, `Missing context module: ${file}`);
    const source = fs.readFileSync(fileUrl, 'utf8');
    assert.doesNotMatch(source, /mockData|INITIAL_(?:SERVICES|ORDERS|USERS|CLIENTS|SETTINGS)/);
  }
});
