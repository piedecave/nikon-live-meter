'use strict';

(() => {
  const tabs = { live: 'meter', calibrazione: 'tools' };

  function updateNavigation() {
    const section = location.hash === '#calibrazione' ? 'calibrazione' : 'live';
    for (const [hash, name] of Object.entries(tabs)) {
      const current = hash === section;
      document.getElementById('view-' + name).hidden = !current;
      const link = document.getElementById('tab-' + name);
      if (current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', updateNavigation);
  updateNavigation();
})();
