// Explorer boot: input and the small banner. There is no race mode.
const CAL = true;
const EXPLORE = true;
const keys = {};
let gameState = 'explore';
let bannerTimer = 0;

function store() {}
function recall(_key, fallback) { return fallback; }

function showBanner(text, secs = 2.5) {
  const b = document.getElementById('banner');
  if (!b) return;
  b.textContent = text;
  b.style.display = 'block';
  bannerTimer = secs;
}

window.addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  keys[e.code] = true;
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (typeof exploreKey === 'function') exploreKey(e);
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
