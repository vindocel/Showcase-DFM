/* Shared navigation between the two mods and their independent guides. */
(() => {
  const t = (key) => window.DFM_I18N.t(key);
  const nav = document.querySelector('.header-actions nav');
  if (!nav) return;
  const currentMod = document.body.dataset.mod === 'flux' ? 'flux' : 'miner';
  const currentGuide = document.body.classList.contains('guide-page');
  const projects = [
    { id: 'miner', name: 'Dimensional Flux Miner', home: 'index.html', guide: 'guia.html', icon: 'favicon.svg' },
    { id: 'flux', name: 'Dimensional Flux', home: 'dimensional-flux.html', guide: 'dimensional-flux-guia.html', icon: 'branding/dimensional-flux-symbol.svg?v=2' }
  ];
  const links = [...nav.children];
  const menus = [];
  function closeAll(except) { menus.forEach(menu => { if (menu !== except) menu.close(); }); }
  function dropdown(anchor, guide) {
    const host = document.createElement('div'); host.className = 'mod-menu';
    const button = document.createElement('button'); button.type = 'button'; button.className = 'mod-menu-toggle';
    button.textContent = t(guide ? 'ui.complete_guide' : 'nav.explore_mods');
    button.classList.toggle('nav-current', guide === currentGuide);
    const chevron = document.createElement('span'); chevron.textContent = '⌄'; chevron.setAttribute('aria-hidden', 'true'); button.append(chevron);
    const panel = document.createElement('div'); panel.className = 'mod-menu-panel'; panel.id = guide ? 'mod-guides-menu' : 'mod-explore-menu'; panel.hidden = true; panel.setAttribute('role', 'menu'); panel.setAttribute('aria-label', button.textContent);
    button.setAttribute('aria-haspopup', 'menu'); button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', panel.id);
    const options = projects.map(project => {
      const link = document.createElement('a'); const url = new URL(guide ? project.guide : project.home, location.href);
      url.searchParams.set('lang', window.DFM_I18N.lang); link.href = url.href; link.setAttribute('role', 'menuitem');
      const icon = document.createElement('img'); icon.src = project.icon; icon.alt = ''; icon.width = icon.height = 28;
      const text = document.createElement('span'); text.textContent = project.name;
      if (guide && project.id === 'flux') { const badge = document.createElement('small'); badge.textContent = t('flux.guide.status'); text.append(badge); }
      link.append(icon, text);
      if (project.id === currentMod && guide === currentGuide) link.setAttribute('aria-current', 'page');
      panel.append(link); return link;
    });
    function close(focus = false) { panel.hidden = true; button.setAttribute('aria-expanded', 'false'); if (focus) button.focus(); }
    function open(focus) { closeAll(menu); panel.hidden = false; button.setAttribute('aria-expanded', 'true'); if (focus) options[focus === 'last' ? options.length - 1 : 0].focus(); }
    const menu = { host, close }; menus.push(menu);
    button.addEventListener('click', () => panel.hidden ? open() : close());
    button.addEventListener('keydown', event => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); open(event.key === 'ArrowUp' ? 'last' : 'first'); } });
    host.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') open(); });
    host.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch' && !host.contains(document.activeElement)) close(); });
    host.addEventListener('focusout', event => { if (!host.contains(event.relatedTarget)) close(); });
    panel.addEventListener('keydown', event => {
      const index = options.indexOf(document.activeElement);
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); }
      else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) { event.preventDefault(); options[event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length].focus(); }
    });
    host.append(button, panel); anchor.replaceWith(host);
  }
  dropdown(links[0], false); dropdown(links[2], true);
  document.addEventListener('pointerdown', event => { if (!menus.some(menu => menu.host.contains(event.target))) closeAll(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeAll(); });
})();
