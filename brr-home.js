/* Bigger Reactors Rework home page: draws a reactor under construction with the mod's own block textures. */
(() => {
  'use strict';
  const stage = document.querySelector('#brr-build');
  if (!stage) return;
  const tex = name => 'url(images/brr-home/' + name + '.png)';
  const LOOKS = {
    casing: { side: tex('reactor_casing') },
    glass: { side: tex('reactor_glass') },
    terminal: { side: tex('reactor_casing'), front: 'terminal' },
    port: { side: tex('reactor_casing'), front: tex('reactor_coolant_port') },
    rod: { side: tex('reactor_fuel_rod'), top: tex('reactor_fuel_rod_end') },
    control: { side: tex('reactor_control_rod') }
  };
  // [x, y, z, look]: a 3 x 3 floor, part of the walls, the fuel column and the next block about to land.
  const BLOCKS = [];
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) BLOCKS.push([x, 0, z, 'casing']);
  BLOCKS.push([-1, 1, -1, 'casing'], [0, 1, -1, 'casing'], [1, 1, -1, 'casing'], [-1, 1, 0, 'port'], [-1, 1, 1, 'casing'],
    [0, 1, 1, 'terminal'], [1, 1, 1, 'casing'], [1, 1, 0, 'glass'], [0, 1, 0, 'rod'], [0, 2, 0, 'rod'], [0, 3, 0, 'control'],
    [-1, 2, -1, 'casing'], [0, 2, -1, 'casing'], [-1, 2, 0, 'glass']);
  // The two corners still missing on the top layer: one at the back, one at the front.
  const NEXT = [[1, 2, -1, 'casing'], [-1, 2, 1, 'casing']];
  function cube([x, y, z, look], extra) {
    const block = document.createElement('div'); block.className = 'brr-cube' + (extra ? ' ' + extra : '');
    block.style.setProperty('--x', x); block.style.setProperty('--y', y); block.style.setProperty('--z', z);
    const data = LOOKS[look];
    block.style.setProperty('--side', data.side);
    if (data.top) block.style.setProperty('--top', data.top);
    for (const face of ['top', 'front', 'back', 'left', 'right']) {
      const el = document.createElement('div'); el.className = 'brr-face ' + face;
      // The terminal screen faces the front of the build, like a placed reactor terminal.
      if (face === 'front' && data.front === 'terminal') { el.classList.add('terminal'); el.style.backgroundImage = tex('reactor_terminal'); }
      else if (face === 'front' && data.front) el.style.backgroundImage = data.front;
      block.append(el);
    }
    stage.append(block);
  }
  BLOCKS.forEach(block => cube(block));
  NEXT.forEach(block => cube(block, 'brr-ghost'));
  cube(NEXT[0], 'brr-drop'); cube(NEXT[1], 'brr-drop second');
})();
