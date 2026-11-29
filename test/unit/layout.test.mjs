import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layers } from '../../scripts/lib/layout.mjs';

test('layers put foundations at 0 and each node above what it depends on', () => {
  const nodes = ['web', 'api', 'core', 'store', 'lone'].map((id) => ({ id }));
  const edges = [{ source: 'web', target: 'api' }, { source: 'api', target: 'core' }, { source: 'web', target: 'store' }, { source: 'store', target: 'core' }, { source: 'x', target: 'core' }, { source: 'core', target: 'core' }];
  const { positions, layers: n, cyclic } = layers(nodes, edges);
  assert.equal(positions.core.layer, 0);
  assert.equal(positions.lone.layer, 0);
  assert.equal(positions.api.layer, 1);
  assert.equal(positions.web.layer, 2);
  assert.equal(n, 3);
  assert.deepEqual(cyclic, []);
  assert.equal(positions.core.width, 2);
  assert.deepEqual(new Set([positions.core.order, positions.lone.order]), new Set([0, 1]));
});

test('a cycle is reported and does not hang the layering', () => {
  const { positions, cyclic } = layers([{ id: 'a' }, { id: 'b' }], [{ source: 'a', target: 'b' }, { source: 'b', target: 'a' }]);
  assert.equal(cyclic.length, 1);
  assert.ok(Number.isInteger(positions.a.layer) && Number.isInteger(positions.b.layer));
});

test('the sweeps order a layer by its neighbours', () => {
  const nodes = ['t1', 't2', 'b1', 'b2'].map((id) => ({ id }));
  const edges = [{ source: 't1', target: 'b2' }, { source: 't2', target: 'b1' }];
  const { positions } = layers(nodes, edges, { sweeps: 4 });
  assert.equal(positions.t1.order < positions.t2.order, positions.b2.order < positions.b1.order);
});
