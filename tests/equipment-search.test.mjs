import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';

const { outputText } = ts.transpileModule(readFileSync(new URL('../src/utils/equipmentSearch.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { filterEquipment, equipmentOwnerOptions } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const items = [{ id: 'camera', name: 'Sony A6400', ownerName: 'Nabil' }, { id: 'tripod', name: 'Tripod kamera', ownerName: ' nabil ' }, { id: 'mic', name: 'Mic wireless', ownerName: 'Dina' }];

test('all equipment is visible by default and name search ignores case and outer whitespace', () => {
  assert.deepEqual(filterEquipment(items, '', 'ALL'), items);
  assert.deepEqual(filterEquipment(items, ' SONY ', 'ALL').map(item => item.id), ['camera']);
});
test('owner and name filters combine, with an empty result instead of unrelated bookings', () => {
  assert.deepEqual(filterEquipment(items, '', 'nabil').map(item => item.id), ['camera', 'tripod']);
  assert.deepEqual(filterEquipment(items, 'mic', 'nabil'), []);
  assert.deepEqual(filterEquipment(items, 'mic', 'dina').map(item => item.id), ['mic']);
});
test('owner choices deduplicate spelling case and surrounding whitespace', () => {
  assert.deepEqual(equipmentOwnerOptions(items), [{ value: 'dina', label: 'Dina' }, { value: 'nabil', label: 'Nabil' }]);
});
