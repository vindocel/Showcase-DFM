/* Shared navigation between the two mods and their independent guides. */
(() => {
  const t = (key) => window.DFM_I18N.t(key);
  const nav = document.querySelector('.header-actions nav');
  if (!nav) return;
  // Pages of other mods (such as the Bigger Reactors Rework plant viewer) keep the shared menus without a current mod.
  const currentMod = { flux: 'flux', brr: 'brr' }[document.body.dataset.mod] || 'miner';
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

  // Small screens: a single hamburger button opens a panel with collapsible sections (mods, guides, language).
  const actions = nav.parentElement, header = document.querySelector('.site-header');
  if (actions) mobileMenu();
  function mobileMenu() {
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
  const toggle = el('button', 'mobile-menu-toggle'); toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-controls', 'mobile-menu'); toggle.setAttribute('aria-label', t('ui.open_menu'));
  toggle.innerHTML = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path class="bar-1" d="M4 6.5h16"/><path class="bar-2" d="M4 12h16"/><path class="bar-3" d="M4 17.5h16"/></svg>';
  const drawer = el('div', 'mobile-menu'); drawer.id = 'mobile-menu'; drawer.setAttribute('aria-hidden', 'true'); drawer.inert = true;
  const inner = el('div', 'mobile-menu-inner'), list = el('div', 'mobile-menu-list'); list.setAttribute('role', 'navigation'); list.setAttribute('aria-label', t('ui.main_navigation'));
  inner.append(list); drawer.append(inner);
  const sections = [];
  function section(label, build, current) {
    const wrap = el('div', 'mobile-section'), head = el('button', 'mobile-section-toggle'), body = el('div', 'mobile-section-body'), content = el('div', 'mobile-section-content');
    head.type = 'button'; head.setAttribute('aria-expanded', 'false'); const chevron = el('span', 'mobile-chevron', '⌄'); chevron.setAttribute('aria-hidden', 'true'); head.append(el('span', '', label), chevron);
    if (current) head.classList.add('nav-current');
    build(content); body.append(content); body.inert = true; wrap.append(head, body); list.append(wrap);
    const item = { set(open) { wrap.classList.toggle('open', open); head.setAttribute('aria-expanded', String(open)); body.inert = !open; } };
    head.addEventListener('click', () => { const open = head.getAttribute('aria-expanded') !== 'true'; sections.forEach(other => other.set(false)); item.set(open); });
    sections.push(item);
  }
  function projectLink(project, guide) {
    const link = el('a', 'mobile-link'); const url = new URL(guide ? project.guide : project.home, location.href);
    url.searchParams.set('lang', window.DFM_I18N.lang); link.href = url.href;
    const icon = el('img'); icon.src = project.icon; icon.alt = ''; icon.width = icon.height = 24; link.append(icon, el('span', '', project.name));
    if (project.id === currentMod && guide === currentGuide) link.setAttribute('aria-current', 'page');
    return link;
  }
  section(t('nav.explore_mods'), c => projects.forEach(p => c.append(projectLink(p, false))), !currentGuide);
  section(t('ui.complete_guide'), c => projects.forEach(p => c.append(projectLink(p, true))), currentGuide);
  if (links[1]) { const how = links[1].cloneNode(true); how.className = 'mobile-link mobile-plain'; how.addEventListener('click', () => setOpen(false)); list.append(how); }
  const languages = window.DFM_LOCALES ? Object.values(window.DFM_LOCALES) : [];
  if (languages.length) section(t('ui.language_9ed43d'), c => languages.forEach(({ meta }) => {
    const option = el('button', 'mobile-link mobile-language', meta.name); option.type = 'button'; option.lang = meta.locale;
    if (meta.code === window.DFM_I18N.lang) option.setAttribute('aria-current', 'true');
    option.addEventListener('click', () => {
      try { localStorage.setItem('dfm-language', meta.code); } catch (error) { /* storage unavailable */ }
      if (meta.code === window.DFM_I18N.lang) { setOpen(false); return; }
      const url = new URL(location.href); url.searchParams.set('lang', meta.code); location.assign(url.href);
    });
    c.append(option);
  }));
  if (links[3]) { const github = links[3].cloneNode(true); github.className = 'mobile-link mobile-plain mobile-github'; list.append(github); }
  function setOpen(open) {
    drawer.classList.toggle('open', open); drawer.setAttribute('aria-hidden', String(!open)); drawer.inert = !open;
    toggle.setAttribute('aria-expanded', String(open)); toggle.setAttribute('aria-label', t(open ? 'ui.close_menu' : 'ui.open_menu'));
    if (!open) sections.forEach(item => item.set(false));
  }
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  actions.append(toggle); (header || actions).append(drawer);
  document.addEventListener('pointerdown', event => { if (!drawer.contains(event.target) && !toggle.contains(event.target)) setOpen(false); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setOpen(false); toggle.focus(); } });
  window.matchMedia?.('(min-width: 641px)').addEventListener?.('change', event => { if (event.matches) setOpen(false); });
  }
  document.addEventListener('pointerdown', event => { if (!menus.some(menu => menu.host.contains(event.target))) closeAll(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeAll(); });
})();
