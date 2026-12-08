// Tiny helpers needed before anything else loads.
// calPairs([x,z,x,z,...]) -> [[x,z],...]  (used by track.js at load time)
function calPairs(a) { const r = []; for (let i = 0; i + 1 < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; }
