// Walk the campus. Must load last.
let lastTime = 0;
function animate(now = 0) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  updateExplore(dt);
  calFrame(!!EX.preview);
  updateSky();
  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) {
      const b = document.getElementById('banner');
      if (b) b.style.display = 'none';
    }
  }
  renderer.render(scene, camera);
}

function init() {
  buildLighting();
  initEnvironment();
  buildCampus();
  startExplore();
  animate();
}

init();
