// Persian content texts: lane B supplies names-adjacent text; lane C supplies stories and guides.
import b from './text-b.js';
import c from './text-c.js';

function merge(a, z) {
  const out = { ...a };
  for (const [k, v] of Object.entries(z)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' ? merge(out[k], v) : v;
  }
  return out;
}

export default merge(b, c);
