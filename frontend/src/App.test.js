import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('App.jsx loads admin and responsavel panels lazily via React.lazy and Suspense', () => {
  const appSource = fs.readFileSync(new URL('./App.jsx', import.meta.url), 'utf8');

  assert.match(appSource, /\blazy\(/);
  assert.match(appSource, /<Suspense\b/);

  const lazyPages = [
    './pages/responsavel/DashboardResponsavel',
    './pages/responsavel/PedidosResponsavel',
    './pages/responsavel/AnalisePedido',
    './pages/responsavel/ProducaoResponsavel',
    './pages/admin/DashboardAdmin',
    './pages/admin/AdminUsuarios',
    './pages/admin/AdminClientes',
    './pages/admin/AdminServicos',
    './pages/admin/AdminPrecos'
  ];

  for (const pagePath of lazyPages) {
    assert.ok(appSource.includes(`import('${pagePath}')`), `Expected dynamic import for ${pagePath}`);
    assert.doesNotMatch(
      appSource,
      new RegExp(`^\\s*import\\b[^;]*['"]${pagePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`, 'm'),
      `Static import not allowed for ${pagePath}`
    );
  }
});
