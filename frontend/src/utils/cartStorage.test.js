import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCartStorage,
  hydrateCartItems,
  serializeCartItems
} from './cartStorage.js';

function createFakeBackend() {
  const data = new Map();
  return {
    get: async (key) => data.get(key) ?? null,
    set: async (key, value) => { data.set(key, value); },
    del: async (key) => { data.delete(key); }
  };
}

test('isolates persisted carts by authenticated userId', async () => {
  const storage = createCartStorage(createFakeBackend());
  const itemA = { cartId: 1, serviceId: 10, name: 'Cartão de Visita', price: 49.9, file: null };
  const itemB = { cartId: 2, serviceId: 20, name: 'Banner Lona', price: 89.0, file: null };

  await storage.saveUserCart(101, [itemA]);
  await storage.saveUserCart(202, [itemB]);

  assert.deepEqual(await storage.loadUserCart(101), [itemA]);
  assert.deepEqual(await storage.loadUserCart(202), [itemB]);

  await storage.clearUserCart(101);
  assert.deepEqual(await storage.loadUserCart(101), []);
  assert.deepEqual(await storage.loadUserCart(202), [itemB]);
});

test('preserves Blob file.raw, strips ephemeral preview and flags missingRaw', () => {
  const blob = new Blob(['pdf-content'], { type: 'application/pdf' });
  const serialized = serializeCartItems([
    {
      cartId: 10,
      serviceId: 3,
      name: 'Folheto',
      price: 75,
      file: {
        name: 'arte.pdf',
        size: blob.size,
        type: 'application/pdf',
        preview: 'blob:http://localhost:5173/temp-id',
        raw: blob
      }
    },
    {
      cartId: 11,
      serviceId: 4,
      name: 'Adesivo',
      price: 35,
      file: {
        name: 'perdida.png',
        size: 1200,
        type: 'image/png',
        preview: 'blob:http://localhost:5173/stale',
        raw: null
      }
    }
  ]);

  assert.equal('preview' in serialized[0].file, false);
  assert.equal(serialized[0].file.raw instanceof Blob, true);

  const hydrated = hydrateCartItems(serialized);
  assert.equal(hydrated[0].file.missingRaw, false);
  assert.equal(hydrated[0].file.raw instanceof Blob, true);
  assert.equal(hydrated[0].file.preview, null);

  assert.equal(hydrated[1].file.missingRaw, true);
  assert.equal(hydrated[1].file.raw, null);
  assert.equal(hydrated[1].file.preview, null);
});

test('handles invalid userIds and malformed cart items safely', async () => {
  const storage = createCartStorage(createFakeBackend());

  await storage.saveUserCart(null, [{ cartId: 1, serviceId: 2 }]);
  await storage.saveUserCart('', [{ cartId: 1, serviceId: 2 }]);
  assert.deepEqual(await storage.loadUserCart(null), []);
  assert.deepEqual(await storage.loadUserCart(''), []);
  await storage.clearUserCart(undefined);

  assert.deepEqual(serializeCartItems(null), []);
  assert.deepEqual(hydrateCartItems('invalid'), []);
  assert.deepEqual(serializeCartItems([{ name: 'Sem ids' }, { cartId: 1, serviceId: 5, name: 'Válido' }]), [
    { cartId: 1, serviceId: 5, name: 'Válido', file: null }
  ]);
});
