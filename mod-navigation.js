/* Shared navigation between the two mods and their independent guides. */
(() => {
  const t = (key) => window.DFM_I18N.t(key);
  const nav = document.querySelector('.header-actions nav');
  if (!nav) return;
  // Bigger Reactors Rework pages (home and plant viewer) are marked as that mod.
  const currentMod = { flux: 'flux', brr: 'brr' }[document.body.dataset.mod] || 'miner';
  const currentGuide = document.body.classList.contains('guide-page');
  const projects = [
    { id: 'miner', name: 'Dimensional Flux Miner', home: 'index.html', guide: 'guia.html', icon: 'favicon.svg' },
    { id: 'flux', name: 'Dimensional Flux', home: 'dimensional-flux.html', guide: 'dimensional-flux-guia.html', icon: 'branding/dimensional-flux-symbol.svg?v=2' },
    // The Bigger Reactors Rework page is under construction and has no guide yet.
    { id: 'brr', name: 'Bigger Reactors Rework', home: 'bigger-reactors.html', guide: null, icon: 'branding/bigger-reactors-rework-symbol.svg?v=3' }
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
    const options = projects.filter(project => !guide || project.guide).map(project => {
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

  // Permanent invite to the Dimensional Labs Discord server. On wide screens it sits beside GitHub as a matching
  // button; on small screens, where the nav links collapse into the menu, a square icon stays next to the menu button.
  const DISCORD_INVITE = 'https://discord.gg/YT2yQt4uPW';
  const DISCORD_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/></svg>';
  const actionsBar = nav.parentElement;
  function discordLink(className, label) {
    const link = document.createElement('a'); link.className = className; link.href = DISCORD_INVITE;
    link.target = '_blank'; link.rel = 'noopener noreferrer'; link.title = t('ui.discord_join');
    link.innerHTML = DISCORD_ICON;
    if (label) {
      // Same layout as the GitHub button: icon, name and the outward arrow.
      const arrow = document.createElement('span'); arrow.className = 'link-arrow'; arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '↗';
      link.append(document.createTextNode('Discord'), arrow);
    } else link.setAttribute('aria-label', t('ui.discord_join'));
    return link;
  }
  if (actionsBar && !actionsBar.querySelector('.discord-pill')) {
    const github = links[3];
    // The GitHub button gets the GitHub mark before its name, like the Discord button.
    if (github && !github.querySelector('.link-icon')) github.insertAdjacentHTML('afterbegin', '<svg class="link-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>');
    if (github && github.parentElement === nav) {
      const group = document.createElement('span'); group.className = 'community-links';
      nav.insertBefore(group, github); group.append(github, discordLink('discord-pill', true));
    } else nav.append(discordLink('discord-pill', true));
    const picker = actionsBar.querySelector('.language-picker');
    const square = discordLink('discord-link', false);
    picker ? actionsBar.insertBefore(square, picker) : actionsBar.append(square);
  }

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
  section(t('ui.complete_guide'), c => projects.filter(p => p.guide).forEach(p => c.append(projectLink(p, true))), currentGuide);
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
