import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCurrency,
  formatDate,
  isValidCPF,
  isValidCNPJ,
  maskCPF,
  maskCNPJ,
  maskPhone,
  maskCEP
} from './brazilianFormats.js';

test('formatCurrency formats valid numbers and falls back safely', () => {
  const formatted = formatCurrency(1234.56).replace(/\u00a0/g, ' ');
  assert.equal(formatted, 'R$ 1.234,56');
  const zeroFormatted = formatCurrency('invalid').replace(/\u00a0/g, ' ');
  assert.equal(zeroFormatted, 'R$ 0,00');
});

test('formatDate formats valid dates and handles invalid values safely', () => {
  assert.equal(formatDate(null), '-');
  assert.equal(formatDate('not-a-date'), '-');
  assert.match(formatDate('2026-10-06T12:30:00Z'), /\d{2}\/\d{2}\/2026/);
  assert.match(formatDate('2026-10-06T12:30:00Z', { withTime: true }), /\d{2}\/\d{2}\/2026/);
});

test('masks format CPF, CNPJ, phone, and CEP correctly', () => {
  assert.equal(maskCPF('52998224725'), '529.982.247-25');
  assert.equal(maskCNPJ('11222333000181'), '11.222.333/0001-81');
  assert.equal(maskPhone('82998244632'), '(82) 99824-4632');
  assert.equal(maskPhone('8236411234'), '(82) 3641-1234');
  assert.equal(maskCEP('57480000'), '57480-000');
});

test('CPF and CNPJ validation accepts valid check digits and rejects invalid ones', () => {
  assert.equal(isValidCPF('52998224725'), true);
  assert.equal(isValidCPF('11111111111'), false);
  assert.equal(isValidCPF('52998224720'), false);

  assert.equal(isValidCNPJ('11222333000181'), true);
  assert.equal(isValidCNPJ('00000000000000'), false);
  assert.equal(isValidCNPJ('11222333000182'), false);
});
