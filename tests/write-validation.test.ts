import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWrite } from '../lib/validate-write';
import { databaseWriteError } from '../lib/database-errors';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const userId = '10000000-0000-4000-8000-000000000001';
const patient = { full_name: 'SYNTHETIC TEST', guardian_name: 'SYNTHETIC CONTACT', phone: '0590000000' };

test('UUID validation rejects arbitrary hyphens, malformed grouping, null and empty ids', () => {
  for (const id of ['-'.repeat(36), 'a'.repeat(36), '10000000-0000-4000-8000-00000000000z', '', null, 1]) {
    const result = validateWrite('patients', 'admin', userId, { ...patient, id });
    assert.equal(result.ok, false, String(id));
  }
  assert.equal(validateWrite('patients', 'admin', userId, { ...patient, id: userId }).ok, true);
  assert.equal(validateWrite('patients', 'admin', userId, patient).ok, true);
});

test('self-account guard runs on parsed fields and rejects invalid types before business rules', () => {
  const base = { id: userId, full_name: 'SYNTHETIC ADMIN' };
  for (const values of [{ role: 'admin', active: 'false' }, { role: 'admin', active: false }, { role: 'reception', active: true }, { role: {}, active: true }]) {
    assert.equal(validateWrite('profiles', 'admin', userId, { ...base, ...values }).ok, false);
  }
  const valid = validateWrite('profiles', 'admin', userId, { ...base, role: 'admin', active: true, ignored: 'not persisted' });
  assert.equal(valid.ok, true);
  if (valid.ok) assert.equal(Object.hasOwn(valid.data, 'ignored'), false);
});

test('input is a JSON object; protected ledgers and unsafe logos are rejected', () => {
  for (const body of [null, [], 'not an object']) assert.equal(validateWrite('patients', 'admin', userId, body).ok, false);
  assert.equal(validateWrite('payments', 'admin', userId, { id: userId }).ok, false);
  const settings = { name: 'SYNTHETIC CENTER', timezone: 'Asia/Gaza', currency: 'ILS' };
  assert.equal(validateWrite('center_settings', 'admin', userId, { ...settings, logo_url: 'javascript:alert(1)' }).ok, false);
  assert.equal(validateWrite('center_settings', 'admin', userId, { ...settings, logo_url: 'data:image/webp;base64,AAAA' }).ok, true);
});

test('error mapping depends solely on SQLSTATE, not localized database messages', () => {
  for (const code of ['I0001', 'I0002', 'I0003', 'I0004', 'I0005', 'I0006', 'I0007', 'I0008', 'I0009', 'I0010', '23P01']) {
    assert.ok(databaseWriteError({ code }).status < 500);
  }
  const misleading = { code: 'XX000', message: 'Outside specialist working hours; Payment exceeds remaining balance; private details' };
  assert.equal(databaseWriteError(misleading).status, 500);
  assert.doesNotMatch(databaseWriteError(misleading).error, /private details|working hours|exceeds/);
});

test('all six previously reported missing workspace helpers are declared', () => {
  const source = ts.createSourceFile('workspace.tsx', ['components/use-workspace.tsx','components/ui/primitives.tsx'].map(p=>readFileSync(p,'utf8')).join('\n'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const names = new Set<string>();
  function visit(node: ts.Node) {
    if (ts.isFunctionDeclaration(node) && node.name) names.add(node.name.text);
    ts.forEachChild(node, visit);
  }
  visit(source);
  for (const name of ['shiftDate', 'exportExcel', 'paymentTable', 'Stat', 'Empty', 'Toolbar']) assert.ok(names.has(name), name);
});
