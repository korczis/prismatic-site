// The layered layout of the umbrella's dependency graph, computed at build time so the page opens
// on a stable, readable picture instead of a force simulation's hairball (skill echarts-viz-layer:
// longest-path layers, then barycentre sweeps, then `layout: 'none'`).
//
// layers(nodes, edges): nodes [{id}], edges [{source, target}] meaning source depends on target.
// -> { [id]: { layer, order } }: layer 0 holds the applications nothing else they need (the
// foundations), each other application sits one layer above the highest one it depends on; order
// is the position inside the layer after the sweeps. A cycle cannot hang it: an edge that closes a
// cycle is ignored for the layering and reported in `cyclic`.

export function layers(nodes, edges, { sweeps = 8 } = {}) {
  const ids = nodes.map((n) => n.id);
  const deps = new Map(ids.map((id) => [id, []]));
  const users = new Map(ids.map((id) => [id, []]));
  for (const { source, target } of edges) {
    if (!deps.has(source) || !deps.has(target) || source === target) continue;
    deps.get(source).push(target);
    users.get(target).push(source);
  }
  const layer = new Map();
  const visiting = new Set();
  const cyclic = [];
  const depth = (id) => {
    if (layer.has(id)) return layer.get(id);
    visiting.add(id);
    let l = 0;
    for (const d of deps.get(id)) {
      if (visiting.has(d)) { cyclic.push([id, d]); continue; }
      l = Math.max(l, depth(d) + 1);
    }
    visiting.delete(id);
    layer.set(id, l);
    return l;
  };
  [...ids].sort().forEach(depth);

  const rows = [];
  for (const id of [...ids].sort()) (rows[layer.get(id)] ||= []).push(id);
  const order = new Map();
  const reindex = () => rows.forEach((row) => row.forEach((id, i) => order.set(id, i)));
  reindex();
  const bary = (id, neighbours) => {
    const ns = neighbours.get(id).filter((n) => order.has(n));
    return ns.length ? ns.reduce((s, n) => s + order.get(n) / Math.max(1, rows[layer.get(n)].length), 0) / ns.length : null;
  };
  for (let s = 0; s < sweeps; s += 1) {
    const down = s % 2 === 0;
    const seq = down ? rows.map((_, i) => i) : rows.map((_, i) => rows.length - 1 - i);
    for (const i of seq) {
      const row = rows[i];
      if (!row) continue;
      const key = new Map(row.map((id, k) => {
        const b = bary(id, down ? deps : users);
        return [id, b === null ? k / Math.max(1, row.length) : b];
      }));
      row.sort((a, b) => key.get(a) - key.get(b) || a.localeCompare(b));
      reindex();
    }
  }
  const out = {};
  for (const id of ids) out[id] = { layer: layer.get(id), order: order.get(id), width: rows[layer.get(id)].length };
  return { positions: out, layers: rows.length, cyclic };
}
