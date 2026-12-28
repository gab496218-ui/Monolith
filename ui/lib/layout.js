// Pane layout as a tree: { t: "pane", id } or { t: "split", dir: "h" (side by side) | "v" (stacked), kids, sizes }.
(function (root) {
  const leaf = (id) => ({ t: "pane", id });
  const ids = (n) => (n.t === "pane" ? [n.id] : n.kids.flatMap(ids));
  const norm = (sizes) => { const t = sizes.reduce((a, b) => a + b, 0) || 1; return sizes.map((s) => s / t); };

  function split(tree, target, newId, dir) {
    if (tree.t === "pane") return tree.id === target ? { t: "split", dir, kids: [tree, leaf(newId)], sizes: [0.5, 0.5] } : tree;
    const i = tree.kids.findIndex((k) => k.t === "pane" && k.id === target);
    if (i >= 0 && tree.dir === dir) {
      const kids = [...tree.kids], sizes = [...tree.sizes];
      kids.splice(i + 1, 0, leaf(newId));
      sizes.splice(i, 1, sizes[i] / 2, sizes[i] / 2);
      return { ...tree, kids, sizes };
    }
    return { ...tree, kids: tree.kids.map((k) => split(k, target, newId, dir)) };
  }

  function remove(tree, id) {
    if (tree.t === "pane") return tree.id === id ? null : tree;
    const kids = [], sizes = [];
    tree.kids.forEach((k, i) => { const r = remove(k, id); if (r) { kids.push(r); sizes.push(tree.sizes[i]); } });
    if (!kids.length) return null;
    if (kids.length === 1) return kids[0];
    return { ...tree, kids, sizes: norm(sizes) };
  }

  // Presets reuse existing panes in order; list must hold exactly n ids.
  function preset(list) {
    const [a, b, c, d] = list.map(leaf);
    switch (list.length) {
      case 1: return a;
      case 2: return { t: "split", dir: "h", kids: [a, b], sizes: [0.5, 0.5] };
      case 3: return { t: "split", dir: "h", kids: [a, { t: "split", dir: "v", kids: [b, c], sizes: [0.5, 0.5] }], sizes: [0.5, 0.5] };
      case 4: return { t: "split", dir: "v", kids: [{ t: "split", dir: "h", kids: [a, b], sizes: [0.5, 0.5] }, { t: "split", dir: "h", kids: [c, d], sizes: [0.5, 0.5] }], sizes: [0.5, 0.5] };
      default: return { t: "split", dir: "h", kids: list.map(leaf), sizes: list.map(() => 1 / list.length) };
    }
  }

  // Same shape, panes renamed through map (for saved layouts).
  const remap = (n, map) => (n.t === "pane" ? leaf(map[n.id]) : { ...n, kids: n.kids.map((k) => remap(k, map)) });

  function valid(n, depth = 0) {
    if (!n || depth > 12) return false;
    if (n.t === "pane") return typeof n.id === "string";
    return n.t === "split" && (n.dir === "h" || n.dir === "v") && Array.isArray(n.kids) && n.kids.length >= 2
      && Array.isArray(n.sizes) && n.sizes.length === n.kids.length && n.kids.every((k) => valid(k, depth + 1));
  }

  function moved(items, from, to) {
    const copy = items.slice();
    if (from >= 0 && to >= 0 && from < copy.length && to < copy.length)
      copy.splice(to, 0, ...copy.splice(from, 1));
    return copy;
  }
  const api = { moved, leaf, ids, split, remove, preset, remap, valid, norm };
  if (typeof module !== "undefined") module.exports = api;
  else root.Layout = api;
})(this);
