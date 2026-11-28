/* Bigger Reactors Rework plant viewer: rebuilds the calculator's build from the link fragment and draws it in 3D.
   The build travels only in the URL fragment (#v1.<deflate+base64url>), which browsers never send to the server. */
(() => {
  'use strict';
  const BRR = 'biggerreactorsrework:';
  const PATTERNS = ['CHECKER', 'GRID2', 'GRID3'];
  const INLETS = new Set(['REACTOR_COLD_IN', 'TURBINE_STEAM_IN', 'EXCHANGER_HOT_IN', 'EXCHANGER_WATER_IN']);
  const jdiv = (a, b) => Math.trunc(a / b);
  const key = (x, y, z) => x + ',' + y + ',' + z;

  // ------------------------------------------------------------ link

  function bytesFromBase64Url(text) {
    const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4);
    const binary = atob(padded); const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  async function decode(hash) {
    const match = /^#?v1\.([A-Za-z0-9_-]{8,700})$/.exec(hash || '');
    if (!match) throw new Error('invalid');
    const stream = new Blob([bytesFromBase64Url(match[1])]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const data = JSON.parse(await new Response(stream).text());
    if (data.v !== 1 || !Array.isArray(data.r) || data.r.length !== 6) throw new Error('invalid');
    return data;
  }

  // ------------------------------------------------------------ designs (same rules as the mod's calculator)

  function reactor(payload) {
    const [x, y, z, pattern, moderator, insertion] = payload.r;
    const name = PATTERNS[pattern] || 'CHECKER', liquid = !moderator;
    const offset = size => Math.trunc((size - 1) / 2) % 3;
    const rod = (i, k) => name === 'CHECKER' ? (i + k) % 2 === 0 : name === 'GRID2' ? i % 2 === 0 && k % 2 === 0
      : i % 3 === offset(x) && k % 3 === offset(z);
    const manifold = (i, k) => liquid && !rod(i, k) && (i > 0 && rod(i - 1, k) || i < x - 1 && rod(i + 1, k)
      || k > 0 && rod(i, k - 1) || k < z - 1 && rod(i, k + 1));
    return { x, y, z, moderator, insertion, liquid, rod, manifold, dims: [x + 2, y + 2, z + 2] };
  }

  function exchanger(payload) {
    if (!payload.x) return null;
    const [length, rows, layers] = payload.x;
    const inset = layers === 1 ? 1 : 2, width = length + 2 * inset, height = 2 * rows + 1, depth = 3 * layers + 1;
    const top = 2 * rows - 1, portDepth = 3 * (layers - 1) + 1;
    const coldOut = [0, layers % 2 === 0 ? 1 : top, portDepth], steamOut = [width - 1, coldOut[1], portDepth + 1];
    const channels = new Map();
    for (let layer = 0; layer < layers; layer++) {
      const z = 3 * layer + 1;
      for (let r = 0; r < rows; r++) {
        const y = layer % 2 === 0 ? 2 * r + 1 : top - 2 * r;
        for (let x = inset; x < inset + length; x++) { channels.set(key(x, y, z), 1); channels.set(key(x, y, z + 1), 2); }
        if (r < rows - 1) {
          const turn = y + (layer % 2 === 0 ? 1 : -1);
          channels.set(key(r % 2 === 0 ? inset + length - 1 : inset, turn, z), 1);
          channels.set(key(r % 2 === 0 ? inset : inset + length - 1, turn, z + 1), 2);
        }
      }
      if (layer < layers - 1) {
        const y = layer % 2 === 0 ? top : 1;
        for (let step = 0; step <= 3; step++) { channels.set(key(1, y, z + step), 1); channels.set(key(width - 2, y, z + 1 + step), 2); }
      }
    }
    if (layers > 1) {
      channels.set(key(1, 1, 1), 1); channels.set(key(coldOut[0] + 1, coldOut[1], coldOut[2]), 1);
      channels.set(key(width - 2, 1, 2), 2); channels.set(key(steamOut[0] - 1, steamOut[1], steamOut[2]), 2);
    }
    return { length, rows, layers, width, dims: [width, height, depth], coldOut, steamOut, channels,
      portHeight: Math.max(coldOut[1], steamOut[1]), portDepth };
  }

  function turbine(payload) {
    if (!payload.tb) return null;
    const [arm, blades, spacer, coils, flow] = payload.tb;
    const side = 2 * arm + 1, perLayer = side * side - 1, coilLayers = Math.trunc((coils + perLayer - 1) / perLayer);
    const shaft = blades + spacer + coilLayers;
    return { arm, blades, spacer, coils, flow, coil: payload.coil, side, perLayer, shaft, dims: [side + 2, shaft + 2, side + 2] };
  }

  function shell([w, h, d], block, parts) {
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) for (let z = 0; z < d; z++)
      if (x === 0 || x === w - 1 || y === 0 || y === h - 1 || z === 0 || z === d - 1) parts.set(key(x, y, z), [block, '']);
  }
  const portState = role => INLETS.has(role) ? 'inlet' : 'outlet';

  function reactorLayout(r, ports) {
    const [w, h, d] = r.dims, parts = new Map();
    shell(r.dims, BRR + 'reactor_casing', parts);
    for (let i = 0; i < r.x; i++) for (let k = 0; k < r.z; k++) {
      const block = r.rod(i, k) ? BRR + 'reactor_fuel_rod' : r.manifold(i, k) ? BRR + 'reactor_manifold' : r.moderator || null;
      if (block) for (let j = 0; j < r.y; j++) parts.set(key(i + 1, j + 1, k + 1), [block, '']);
    }
    for (let i = 0; i < r.x; i++) for (let k = 0; k < r.z; k++) if (r.rod(i, k)) parts.set(key(i + 1, h - 1, k + 1), [BRR + 'reactor_control_rod', '']);
    parts.set(key(0, 1, jdiv(d, 2)), [BRR + 'reactor_terminal', '']);
    parts.set(key(jdiv(w, 2), 1, 0), [BRR + 'reactor_access_port', 'inlet']);
    parts.set(key(jdiv(w, 2), 1, d - 1), [BRR + 'reactor_access_port', 'outlet']);
    if (r.liquid) for (const [role, p] of ports) parts.set(key(...p), [BRR + 'reactor_coolant_port', portState(role)]);
    else parts.set(key(w - 1, 1, jdiv(d, 2)), [BRR + 'reactor_power_tap', '']);
    return { kind: 'reactor', size: r.dims, parts, ports: r.liquid ? ports : [] };
  }

  function exchangerLayout(x) {
    const [w, , d] = x.dims, parts = new Map();
    shell(x.dims, BRR + 'heat_exchanger_casing', parts);
    for (const [position, kind] of x.channels) parts.set(position, [BRR + (kind === 1 ? 'heat_exchanger_condenser_channel' : 'heat_exchanger_evaporator_channel'), '']);
    const ports = [['EXCHANGER_HOT_IN', [0, 1, 1]], ['EXCHANGER_COLD_OUT', x.coldOut], ['EXCHANGER_WATER_IN', [w - 1, 1, 2]], ['EXCHANGER_STEAM_OUT', x.steamOut]];
    for (const [role, p] of ports) {
      const circuit = role === 'EXCHANGER_HOT_IN' || role === 'EXCHANGER_COLD_OUT' ? 'hot' : 'water';
      parts.set(key(...p), [BRR + 'heat_exchanger_fluid_port', circuit + ',' + portState(role)]);
    }
    parts.set(key(1, 1, d - 1), [BRR + 'heat_exchanger_terminal', '']);
    return { kind: 'exchanger', size: x.dims, parts, ports };
  }

  function ring(arm) {
    const positions = [];
    for (let dx = -arm; dx <= arm; dx++) for (let dz = -arm; dz <= arm; dz++) if (dx || dz) positions.push([dx, dz]);
    return positions.sort((a, b) => Math.max(Math.abs(a[0]), Math.abs(a[1])) - Math.max(Math.abs(b[0]), Math.abs(b[1])) || a[0] - b[0] || a[1] - b[1]);
  }

  function turbineLayout(t, ports) {
    const [w, h, d] = t.dims, c = t.arm + 1, parts = new Map(), positions = ring(t.arm);
    shell(t.dims, BRR + 'turbine_casing', parts);
    parts.set(key(c, 0, c), [BRR + 'turbine_rotor_bearing', '']); parts.set(key(c, h - 1, c), [BRR + 'turbine_rotor_bearing', '']);
    for (let layer = 0; layer < t.shaft; layer++) {
      const py = layer + 1;
      parts.set(key(c, py, c), [BRR + 'turbine_rotor_shaft', '']);
      if (layer < t.blades) {
        for (let distance = 1; distance <= t.arm; distance++) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          parts.set(key(c + dx * distance, py, c + dz * distance), [BRR + 'turbine_rotor_blade', '']);
      } else if (layer >= t.blades + t.spacer) {
        const coilLayer = layer - t.blades - t.spacer;
        positions.forEach(([dx, dz], index) => { if (coilLayer * t.perLayer + index < t.coils) parts.set(key(c + dx, py, c + dz), [t.coil, '']); });
      }
    }
    for (const [role, p] of ports) parts.set(key(...p), [BRR + 'turbine_fluid_port', portState(role)]);
    parts.set(key(w - 1, 1, c), [BRR + 'turbine_power_tap', '']);
    parts.set(key(c, 1, d - 1), [BRR + 'turbine_terminal', '']);
    return { kind: 'turbine', size: t.dims, parts, ports };
  }

  /** Machines side by side with their ports face to face, exactly like the mod's PlantAssembler. */
  function plantLayout(payload) {
    const r = reactor(payload), x = exchanger(payload), t = turbine(payload);
    if (!r.liquid) return { machines: [{ layout: reactorLayout(r, []), offset: [0, 0, 0] }], connections: [] };
    const [rw, rh, rd] = r.dims, [, th, td] = t.dims;
    if (!x) {
      const tz = jdiv(rd - td, 2), zLo = Math.max(1, tz + 1), zHi = Math.min(rd - 2, tz + td - 2), yHi = Math.min(rh, th) - 2;
      if (zHi < zLo || yHi < 1) throw new Error('invalid');
      let steam, water;
      if (zHi > zLo) { steam = [0, 1, zLo]; water = [0, 1, zLo + 1]; } else if (yHi >= 2) { steam = [0, 1, zLo]; water = [0, 2, zLo]; } else throw new Error('invalid');
      const rx = rw - 1;
      return {
        machines: [{ layout: reactorLayout(r, [['REACTOR_HOT_OUT', [rx, steam[1], steam[2]]], ['REACTOR_COLD_IN', [rx, water[1], water[2]]]]), offset: [0, 0, 0] },
          { layout: turbineLayout(t, [['TURBINE_STEAM_IN', [0, steam[1], steam[2] - tz]], ['TURBINE_WATER_OUT', [0, water[1], water[2] - tz]]]), offset: [rw, 0, tz] }],
        connections: [{ from: 0, fromRole: 'REACTOR_HOT_OUT', to: 1, toRole: 'TURBINE_STEAM_IN' }, { from: 1, fromRole: 'TURBINE_WATER_OUT', to: 0, toRole: 'REACTOR_COLD_IN' }]
      };
    }
    const ez = jdiv(rd - 2 - x.portDepth, 2), ex = rw, tx = rw + x.width, tz = ez + 1 - jdiv(td - 2 - x.portDepth, 2), rx = rw - 1;
    return {
      machines: [
        { layout: reactorLayout(r, [['REACTOR_HOT_OUT', [rx, 1, ez + 1]], ['REACTOR_COLD_IN', [rx, x.coldOut[1], ez + x.coldOut[2]]]]), offset: [0, 0, 0] },
        { layout: exchangerLayout(x), offset: [ex, 0, ez] },
        { layout: turbineLayout(t, [['TURBINE_STEAM_IN', [0, x.steamOut[1], ez + x.steamOut[2] - tz]], ['TURBINE_WATER_OUT', [0, 1, ez + 2 - tz]]]), offset: [tx, 0, tz] }],
      connections: [{ from: 0, fromRole: 'REACTOR_HOT_OUT', to: 1, toRole: 'EXCHANGER_HOT_IN' }, { from: 1, fromRole: 'EXCHANGER_COLD_OUT', to: 0, toRole: 'REACTOR_COLD_IN' },
        { from: 1, fromRole: 'EXCHANGER_STEAM_OUT', to: 2, toRole: 'TURBINE_STEAM_IN' }, { from: 2, fromRole: 'TURBINE_WATER_OUT', to: 1, toRole: 'EXCHANGER_WATER_IN' }]
    };
  }

  const api = { decode, plantLayout };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  window.BRR_PLANT = api;

  // ------------------------------------------------------------ page

  const t = (k, vars) => window.DFM_I18N.t(k, vars);
  const T = window.THREE, M = window.BRR_MODELS;
  const nf = new Intl.NumberFormat(window.DFM_I18N?.locale || 'en', { maximumFractionDigits: 1 });
  const nf3 = new Intl.NumberFormat(window.DFM_I18N?.locale || 'en', { maximumFractionDigits: 3 });
  // Direction.values() order in the game, with each step.
  const DIRS = [['down', 0, -1, 0], ['up', 0, 1, 0], ['north', 0, 0, -1], ['south', 0, 0, 1], ['west', -1, 0, 0], ['east', 1, 0, 0]];
  const STEP = Object.fromEntries(DIRS.map(([n, ...v]) => [n, v]));
  const OPPOSITE = { down: 'up', up: 'down', north: 'south', south: 'north', west: 'east', east: 'west' };
  const AXIS = { down: 1, up: 1, north: 2, south: 2, west: 0, east: 0 };
  const POSITIVE = { down: false, up: true, north: false, south: true, west: false, east: true };
  const GLASS_FOR = { [BRR + 'reactor_casing']: BRR + 'reactor_glass', [BRR + 'turbine_casing']: BRR + 'turbine_glass',
    [BRR + 'heat_exchanger_casing']: BRR + 'heat_exchanger_glass' };
  const GLASS = new Set(Object.values(GLASS_FOR));
  const CASINGS = new Set(Object.keys(GLASS_FOR));
  const ROTOR = new Set([BRR + 'turbine_rotor_shaft', BRR + 'turbine_rotor_blade']);
  const CHANNELS = { [BRR + 'heat_exchanger_condenser_channel']: 'hot_channel', [BRR + 'heat_exchanger_evaporator_channel']: 'cold_channel' };
  const SEE_THROUGH = new Set([...GLASS, BRR + 'reactor_fuel_rod', BRR + 'reactor_manifold', ...Object.keys(CHANNELS),
    'minecraft:glass', 'minecraft:ice', ...ROTOR]);
  // Fills shown in the plant: the mod draws live levels; a running plant is shown with both phases present.
  const FILL = { cold: .6, hot: .4, fuel: 1, waste: .15, input: .5, output: .5 };
  const HOT = { [BRR + 'frozen_obsidian']: BRR + 'heated/frozen_obsidian', [BRR + 'liquid_obsidian']: BRR + 'heated/liquid_obsidian',
    'minecraft:water': BRR + 'steam' };

  function blockName(block) {
    const label = t('brr.block.' + block.replace(':', '.'));
    return label.startsWith('brr.block.') ? block.split(':')[1].replace(/_/g, ' ') : label;
  }

  async function start() {
    const root = document.querySelector('#plant-viewer');
    if (!root) return;
    const status = document.querySelector('#plant-status');
    let payload, plant;
    try { payload = await decode(location.hash); plant = plantLayout(payload); } catch {
      root.classList.add('plant-invalid'); status.textContent = t('brr.invalid'); return;
    }
    summary(payload);
    status.textContent = '';
    view(root, plant, payload);
  }

  function summary(p) {
    const box = document.querySelector('#plant-summary'); if (!box) return;
    const [power, fuel, steam, hot, rpm] = p.res || [];
    const coolant = p.mode === 'l' ? blockName(p.mat) : t('brr.solid');
    const rows = [[t('brr.summary.target'), nf.format(p.t) + ' RF/t'], [t('brr.summary.power'), nf.format(power) + ' RF/t'],
      [t('brr.summary.fuel'), nf3.format(fuel) + ' mB/t'], [t('brr.summary.mode'), p.mode === 'l' ? t('brr.liquid') : t('brr.solid')],
      [p.mode === 'l' ? t('brr.summary.coolant') : t('brr.summary.moderator'), p.mode === 'l' ? coolant : blockName(p.r[4])],
      [t('brr.summary.insertion'), nf.format(p.r[5]) + '%']];
    if (p.mode === 'l') {
      rows.push([t('brr.summary.coil'), blockName(p.coil)], [t('brr.summary.steam'), nf.format(steam) + ' mB/t'], [t('brr.summary.rpm'), nf.format(rpm)]);
      if (p.x) rows.push([t('brr.summary.hot'), nf.format(hot) + ' mB/t']);
      rows.push([t('brr.summary.primary'), nf.format(p.ch[0]) + ' mB']);
      if (p.x) rows.push([t('brr.summary.water'), nf.format(p.ch[1]) + ' mB']);
    }
    rows.push([t('brr.summary.version'), 'Bigger Reactors Rework ' + p.mv + ' · Minecraft ' + p.mc]);
    const list = document.createElement('dl');
    for (const [label, value] of rows) { const dt = document.createElement('dt'); dt.textContent = label; const dd = document.createElement('dd'); dd.textContent = value; list.append(dt, dd); }
    box.append(list);
  }

  function materials(machines) {
    const box = document.querySelector('#plant-materials'); if (!box) return;
    box.querySelectorAll('section').forEach(section => section.remove());
    const total = new Map();
    for (const { kind, size, blocks } of machines) {
      const counts = new Map();
      for (const block of blocks) { counts.set(block, (counts.get(block) || 0) + 1); total.set(block, (total.get(block) || 0) + 1); }
      const section = document.createElement('section');
      const title = document.createElement('h3'); title.textContent = t('brr.machine.' + kind) + ' · ' + size.join(' × ');
      section.append(title, table(counts)); box.append(section);
    }
    if (machines.length > 1) {
      const section = document.createElement('section'); const title = document.createElement('h3'); title.textContent = t('brr.total');
      section.append(title, table(total)); box.append(section);
    }
  }

  function table(counts) {
    const list = document.createElement('ul'); list.className = 'plant-material-list';
    [...counts.entries()].sort((a, b) => b[1] - a[1]).forEach(([block, count]) => {
      const item = document.createElement('li'); const name = document.createElement('span'); name.textContent = blockName(block);
      const amount = document.createElement('strong'); amount.textContent = nf.format(count) + '×'; item.append(name, amount); list.append(item);
    });
    return list;
  }

  // ------------------------------------------------------------ block states and models (as the game picks them)

  function variantMatches(condition, props) {
    return !condition || condition.split(',').every(pair => { const [k, v] = pair.split('='); return String(props[k]) === v; });
  }
  function whenMatches(when, props) {
    if (when.OR) return when.OR.some(part => whenMatches(part, props));
    return Object.entries(when).every(([k, v]) => String(v).split('|').includes(String(props[k])));
  }
  function stateModels(block, props) {
    const state = M.states[block]; if (!state) return [];
    if (state.variants) {
      for (const [condition, variant] of Object.entries(state.variants))
        if (variantMatches(condition, props)) return [Array.isArray(variant) ? variant[0] : variant];
      return [];
    }
    return state.multipart.filter(part => !part.when || whenMatches(part.when, props)).map(part => Array.isArray(part.apply) ? part.apply[0] : part.apply);
  }

  // Corner order of each face and its UV corners, as the game bakes block model faces.
  const FACE_CORNERS = {
    down: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]], up: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
    north: [[1, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]], south: [[0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]],
    west: [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]], east: [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]]
  };
  const DEG = Math.PI / 180;
  function variantMatrix(variant) {
    // Block state rotation: rotateYXZ(-y, -x, 0) about the block centre.
    const m = new T.Matrix4().makeTranslation(.5, .5, .5)
      .multiply(new T.Matrix4().makeRotationY(-(variant.y || 0) * DEG)).multiply(new T.Matrix4().makeRotationX(-(variant.x || 0) * DEG))
      .multiply(new T.Matrix4().makeTranslation(-.5, -.5, -.5));
    return m;
  }
  function directionOf(vector) {
    let best = 'up', score = -2;
    for (const [name, x, y, z] of DIRS) { const s = vector.x * x + vector.y * y + vector.z * z; if (s > score) { score = s; best = name; } }
    return best;
  }
  const shadeOf = n => Math.min(1, n.x * n.x * .6 + n.y * n.y * ((3 + n.y) / 4) + n.z * n.z * .8);

  /** Collects quads into one buffer per texture and look, then turns them into meshes. */
  class Builder {
    constructor(materialFor) { this.buckets = new Map(); this.materialFor = materialFor; }
    bucket(texture, look) {
      const key = texture + '|' + look;
      if (!this.buckets.has(key)) this.buckets.set(key, { texture, look, pos: [], uv: [], col: [], idx: [], cells: [] });
      return this.buckets.get(key);
    }
    quad(texture, look, corners, uvs, color, cell) {
      const b = this.bucket(texture, look), base = b.pos.length / 3;
      const e1 = corners[1].clone().sub(corners[0]), e2 = corners[2].clone().sub(corners[0]);
      const normal = e1.cross(e2).normalize(), shade = color.shade === false ? 1 : shadeOf(normal);
      for (let i = 0; i < 4; i++) {
        b.pos.push(corners[i].x, corners[i].y, corners[i].z); b.uv.push(uvs[i][0], uvs[i][1]);
        b.col.push(color.r * shade, color.g * shade, color.b * shade, color.a);
      }
      b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      if (cell) b.cells.push(cell);
    }
    /** Adds a block model: element rotation, then the block state rotation, then ``place`` (position in the world). */
    model(id, variant, place, options = {}) {
      const model = M.models[id]; if (!model) return;
      const rotate = variantMatrix(variant || {}), matrix = place.clone().multiply(rotate);
      const normalMatrix = new T.Matrix3().getNormalMatrix(rotate);
      for (const element of model.el) {
        const from = element.from.map(v => v / 16), to = element.to.map(v => v / 16);
        let elementMatrix = null;
        if (element.rot) {
          const o = element.rot.o.map(v => v / 16), angle = element.rot.d * DEG, axis = element.rot.a;
          const r = axis === 'x' ? new T.Matrix4().makeRotationX(angle) : axis === 'y' ? new T.Matrix4().makeRotationY(angle) : new T.Matrix4().makeRotationZ(angle);
          if (element.rot.s) {
            const s = 1 / Math.cos(angle);
            r.multiply(new T.Matrix4().makeScale(axis === 'x' ? 1 : s, axis === 'y' ? 1 : s, axis === 'z' ? 1 : s));
          }
          elementMatrix = new T.Matrix4().makeTranslation(o[0], o[1], o[2]).multiply(r).multiply(new T.Matrix4().makeTranslation(-o[0], -o[1], -o[2]));
        }
        for (const [face, data] of Object.entries(element.faces)) {
          if (options.skip && options.skip(face, data)) continue;
          const clamp = options.clampFluid && options.clampFluid(data.t);
          if (data.c && options.cull) {
            const dir = directionOf(new T.Vector3(...STEP[data.c]).applyMatrix3(normalMatrix));
            if (options.cull(dir)) continue;
          }
          const corners = FACE_CORNERS[face].map(([x, y, z]) => {
            const v = new T.Vector3(x ? to[0] : from[0], y ? to[1] : from[1], z ? to[2] : from[2]);
            if (elementMatrix) v.applyMatrix4(elementMatrix);
            if (clamp) {
              // Liquid surfaces stay one pixel inside the block, never on a face another block or the rod frame draws.
              v.x = Math.min(15 / 16, Math.max(1 / 16, v.x)); v.z = Math.min(15 / 16, Math.max(1 / 16, v.z));
              if (clamp.top && v.y > 15 / 16) v.y = 15 / 16;
              if (clamp.bottom && v.y < 1 / 16) v.y = 1 / 16;
            }
            return v.applyMatrix4(matrix);
          });
          const [u0, v0, u1, v1] = data.uv.map(v => v / 16), shift = (data.r || 0) / 90;
          const uvs = [0, 1, 2, 3].map(i => { const j = (i + shift) % 4; return [j === 0 || j === 1 ? u0 : u1, 1 - (j === 0 || j === 3 ? v0 : v1)]; });
          this.quad(data.t, options.look || '', corners, uvs, { r: 1, g: 1, b: 1, a: 1, shade: element.noshade ? false : true }, options.cell);
        }
      }
    }
    meshes() {
      const out = [];
      for (const b of this.buckets.values()) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
        g.setAttribute('color', new T.Float32BufferAttribute(b.col, 4)); g.setIndex(b.idx);
        const mesh = new T.Mesh(g, this.materialFor(b.texture, b.look));
        mesh.userData.look = b.look; mesh.renderOrder = b.look === 'fade' || b.look === 'patchfade' || b.look === 'steam' ? 3 : M.textures[b.texture]?.m === 2 ? 2 : 0;
        out.push(mesh);
      }
      return out;
    }
  }

  // ------------------------------------------------------------ fluids (FluidSurfaceMesh / FluidPath / CoolantColumn)

  const EPS = .00001;
  function fluidFaces(box, joined, hidden) {
    const result = [];
    for (let axis = 0; axis < 3; axis++) for (let sign = 0; sign < 2; sign++) {
      if (hidden & (1 << (axis * 2 + sign))) continue;
      const positive = sign === 1, plane = positive ? box[axis + 3] : box[axis], u = (axis + 1) % 3, v = (axis + 2) % 3;
      const neighbors = [], us = new Set([box[u], box[u + 3]]), vs = new Set([box[v], box[v + 3]]);
      for (const other of joined) {
        if (other === box) continue;
        const beyond = positive ? other[axis] <= plane + EPS && other[axis + 3] > plane + EPS : other[axis + 3] >= plane - EPS && other[axis] < plane - EPS;
        if (!beyond || other[u + 3] <= box[u] + EPS || other[u] >= box[u + 3] - EPS || other[v + 3] <= box[v] + EPS || other[v] >= box[v + 3] - EPS) continue;
        neighbors.push(other);
        us.add(Math.min(Math.max(other[u], box[u]), box[u + 3])); us.add(Math.min(Math.max(other[u + 3], box[u]), box[u + 3]));
        vs.add(Math.min(Math.max(other[v], box[v]), box[v + 3])); vs.add(Math.min(Math.max(other[v + 3], box[v]), box[v + 3]));
      }
      const ua = [...us].sort((a, b) => a - b), va = [...vs].sort((a, b) => a - b);
      for (let i = 0; i < ua.length - 1; i++) for (let j = 0; j < va.length - 1; j++) {
        const lu = ua[i], hu = ua[i + 1], lv = va[j], hv = va[j + 1];
        if (hu - lu < EPS || hv - lv < EPS) continue;
        const mu = (lu + hu) / 2, mv = (lv + hv) / 2;
        if (!neighbors.some(o => mu >= o[u] - EPS && mu <= o[u + 3] + EPS && mv >= o[v] - EPS && mv <= o[v + 3] + EPS))
          result.push({ axis, positive, plane, u0: lu, v0: lv, u1: hu, v1: hv });
      }
    }
    return result;
  }
  const faceMask = dir => 1 << (AXIS[dir] * 2 + (POSITIVE[dir] ? 1 : 0));
  function columnSlice(cold, hot, index, height, heated) {
    const scale = cold + hot > 0 ? cold + hot : 1;
    const low = heated ? 0 : height * (1 - cold / scale), high = heated ? height * hot / scale : height;
    return [Math.min(Math.max(low - index, 0), 1), Math.min(Math.max(high - index, 0), 1)];
  }
  const PATH_MIN = 2.02 / 16, PATH_MAX = 1 - PATH_MIN;
  function pathSpan(input, output, index, length, product) {
    const scale = input + output > 0 ? input + output : 1;
    const start = product ? length * (1 - output / scale) : 0, end = product ? length : length * input / scale;
    return [Math.min(Math.max(start - index, 0), 1), Math.min(Math.max(end - index, 0), 1)];
  }
  function pathBoxes(entry, exit, span) {
    if (entry === exit || span[1] <= span[0]) return [];
    const result = [];
    const add = (b, travel, from, to, straight) => {
      const low = Math.max(from, span[0]), high = Math.min(to, span[1]); if (high <= low) return;
      const axis = AXIS[travel]; if (straight) { b[axis] = 0; b[axis + 3] = 1; }
      const min = b[axis], size = b[axis + 3] - min;
      let a = (low - from) / (to - from), z = (high - from) / (to - from);
      if (!POSITIVE[travel]) { const old = a; a = 1 - z; z = 1 - old; }
      b[axis] = min + size * a; b[axis + 3] = min + size * z; result.push(b);
    };
    const arm = (face, travel, from, to) => {
      const b = [PATH_MIN, PATH_MIN, PATH_MIN, PATH_MAX, PATH_MAX, PATH_MAX], axis = AXIS[face];
      if (POSITIVE[face]) { b[axis] = PATH_MAX; b[axis + 3] = 1; } else { b[axis] = 0; b[axis + 3] = PATH_MIN; }
      add(b, travel, from, to, false);
    };
    if (AXIS[entry] === AXIS[exit]) add([PATH_MIN, PATH_MIN, PATH_MIN, PATH_MAX, PATH_MAX, PATH_MAX], OPPOSITE[entry], 0, 1, true);
    else {
      arm(entry, OPPOSITE[entry], 0, PATH_MIN);
      add([PATH_MIN, PATH_MIN, PATH_MIN, PATH_MAX, PATH_MAX, PATH_MAX], OPPOSITE[entry], PATH_MIN, PATH_MAX, false);
      arm(exit, exit, PATH_MAX, 1);
    }
    return result;
  }
  const touches = (box, dir) => POSITIVE[dir] ? box[AXIS[dir] + 3] >= 1 - EPS : box[AXIS[dir]] <= EPS;

  // ------------------------------------------------------------ the scene

  function view(root, plant, payload) {
    const canvasHost = root.querySelector('.plant-canvas');
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    // Textures and shading multiply raw colour values, as the game does.
    renderer.outputColorSpace = T.LinearSRGBColorSpace;
    canvasHost.append(renderer.domElement);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(35, 1, .1, 2000);
    const world = new T.Group(); scene.add(world);

    // Textures: one per sprite; animated strips advance like the game's texture animations.
    const textures = new Map(), animated = [];
    function texture(id) {
      if (textures.has(id)) return textures.get(id);
      const data = M.textures[id]; if (!data) return null;
      const image = new Image(), map = new T.Texture(image);
      map.colorSpace = T.NoColorSpace; map.magFilter = T.NearestFilter; map.minFilter = T.NearestFilter; map.generateMipmaps = false;
      map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
      const frames = data.anim ? data.anim.n : id.endsWith('effect/turbine_steam') ? 64 : 1;
      map.repeat.set(1, 1 / frames); map.offset.set(0, 1 - 1 / frames);
      image.onload = () => { map.needsUpdate = true; };
      image.src = data.src;
      if (data.anim) animated.push({ map, frames, list: data.anim.f, total: data.anim.f.reduce((sum, [, time]) => sum + time, 0) });
      textures.set(id, map); return map;
    }
    const materialCache = new Map();
    // Opens on the whole plant with solid casing, glass walls and animation on; the reader changes it from there.
    let casingMode = 'solid';
    function materialFor(id, look) {
      const key = id + '|' + look;
      if (materialCache.has(key)) return materialCache.get(key);
      const mode = M.textures[id]?.m ?? 0, map = texture(id);
      const material = new T.MeshBasicMaterial({ map, vertexColors: true, side: T.FrontSide });
      if (look === 'fade' || look === 'patchfade') { material.transparent = true; material.depthWrite = false; material.opacity = .16; }
      else if (mode === 2 || look === 'fluid' || look === 'steam') { material.transparent = true; material.depthWrite = look === 'fluid' && mode !== 2; }
      else if (mode === 1) material.alphaTest = .5;
      // Liquids are drawn a little behind any block face that shares their plane, so the two never flicker.
      if (/\/fluid\/|heated\/|water_still/.test(id)) { material.polygonOffset = true; material.polygonOffsetFactor = 1; material.polygonOffsetUnits = 4; }
      if (look === 'steam') material.depthWrite = false;
      if (look.startsWith('patch')) { material.polygonOffset = true; material.polygonOffsetFactor = -1; material.polygonOffsetUnits = -1; if (look === 'patch') material.alphaTest = .5; }
      materialCache.set(key, material); return material;
    }

    // Every block of the plant in world coordinates.
    const cells = new Map(), machines = [];
    let maxY = 0;
    const bounds = new T.Box3();
    plant.machines.forEach(({ layout, offset }, index) => {
      const info = { index, kind: layout.kind, size: layout.size, offset, layout };
      machines.push(info);
      for (const [position, [block, state]] of layout.parts) {
        const [x, y, z] = position.split(',').map(Number);
        const wx = x + offset[0], wy = y + offset[1], wz = z + offset[2];
        cells.set(key(wx, wy, wz), { block, state, machine: index, x, y, z, wx, wy, wz });
        maxY = Math.max(maxY, wy); bounds.expandByPoint(new T.Vector3(wx, wy, wz)); bounds.expandByPoint(new T.Vector3(wx + 1, wy + 1, wz + 1));
      }
    });
    const center = bounds.getCenter(new T.Vector3()), size = bounds.getSize(new T.Vector3());
    world.position.set(-center.x, -center.y, -center.z);
    const machineOf = cell => machines[cell.machine];
    const bound = (v, n) => v === 0 || v === n - 1;
    const isWall = cell => { const [w, h, d] = machineOf(cell).size; return (bound(cell.x, w) ? 1 : 0) + (bound(cell.y, h) ? 1 : 0) + (bound(cell.z, d) ? 1 : 0) === 1; };
    const isShell = cell => { const [w, h, d] = machineOf(cell).size; return bound(cell.x, w) || bound(cell.y, h) || bound(cell.z, d); };

    // Glass: the guide's two wall looks, plus single wall blocks switched by a click.
    let glassWalls = true;
    const switched = new Set();
    function blockAt(cell) {
      if (!cell) return null;
      if (CASINGS.has(cell.block) && isWall(cell) && glassWalls !== switched.has(key(cell.wx, cell.wy, cell.wz))) return GLASS_FOR[cell.block];
      return cell.block;
    }
    const blockAtPos = (x, y, z) => blockAt(cells.get(key(x, y, z)));

    let machineFilter = -1, layer = 0;
    function visible(cell) {
      if (machineFilter >= 0 && cell.machine !== machineFilter) return false;
      if (layer > 0 && cell.wy !== layer - 1) return false;
      if (casingMode === 'hidden' && layer === 0 && (CASINGS.has(blockAt(cell)) || GLASS.has(blockAt(cell))) && isShell(cell)) return false;
      return true;
    }

    function outward(cell) {
      const [w, h, d] = machineOf(cell).size;
      return cell.x === 0 ? 'west' : cell.x === w - 1 ? 'east' : cell.z === 0 ? 'north' : cell.z === d - 1 ? 'south' : cell.y === 0 ? 'down' : 'up';
    }
    const axisPosition = (v, n) => v === 0 ? 'lower' : v === n - 1 ? 'upper' : 'middle';

    /** Block state properties: assembled and connected in the whole view, each block on its own in a single layer. */
    function props(cell, block, whole) {
      const p = {};
      if (CASINGS.has(block)) {
        const [w, h, d] = machineOf(cell).size;
        if (whole) Object.assign(p, { assembled: true, x_axis: axisPosition(cell.x, w), y_axis: axisPosition(cell.y, h), z_axis: axisPosition(cell.z, d) });
        else p.assembled = false;
      } else if (GLASS.has(block) || block === BRR + 'reactor_manifold') {
        for (const [dir, dx, dy, dz] of DIRS) {
          const name = { down: 'bottom', up: 'top' }[dir] || dir;
          const other = blockAtPos(cell.wx + dx, cell.wy + dy, cell.wz + dz);
          // In game a manifold also opens towards the casing; here the casing can be see-through, so a manifold
          // keeps its grille on the shell side and only joins other manifolds.
          const connected = other === block;
          p[name + '_connected'] = whole && connected && cells.get(key(cell.wx + dx, cell.wy + dy, cell.wz + dz)).machine === cell.machine;
        }
      } else if (block === BRR + 'reactor_fuel_rod') {
        const r = machineOf(cell), height = r.size[1] - 2, rod = height * 16;
        const fuel = Math.round(rod * FILL.fuel), waste = Math.round(rod * FILL.waste), level = cell.y - 1;
        p.fuel_level = whole ? Math.max(0, Math.min(16, fuel - level * 16)) : 0;
        p.waste_level = whole ? Math.max(0, Math.min(16, waste - level * 16)) : 0;
      } else {
        p.assembled = whole && isShell(cell); p.facing = outward(cell);
        if (cell.state) {
          const [circuit, way] = cell.state.includes(',') ? cell.state.split(',') : [null, cell.state];
          p.portdirection = way; p.port_direction = way === 'inlet'; p.condenser = circuit === 'hot';
        }
        p.reactoractivity = 'active'; p.turbinestate = 'active'; p.connectionstate = 'connected';
      }
      return p;
    }

    // Heat exchanger channel shapes: straight or corner, turned by the same matrices the mod uses.
    const TOP = 1, BOTTOM = 2, NORTH = 4, SOUTH = 8, EAST = 16, WEST = 32;
    const BIT = { up: TOP, down: BOTTOM, north: NORTH, south: SOUTH, east: EAST, west: WEST };
    const pivot = (...rotations) => {
      const m = new T.Matrix4().makeTranslation(.5, .5, .5);
      for (const [angle, x, y, z] of rotations) m.multiply(new T.Matrix4().makeRotationAxis(new T.Vector3(x, y, z), angle * DEG));
      return m.multiply(new T.Matrix4().makeTranslation(-.5, -.5, -.5));
    };
    const ROTATIONS = new Map([
      [NORTH | SOUTH, pivot([90, 1, 0, 0])], [NORTH, pivot([90, 1, 0, 0])], [SOUTH, pivot([90, 1, 0, 0])],
      [EAST | WEST, pivot([90, 0, 0, 1])], [EAST, pivot([90, 0, 0, 1])], [WEST, pivot([90, 0, 0, 1])],
      [BOTTOM | NORTH, new T.Matrix4()], [BOTTOM | WEST, pivot([90, 0, 1, 0])], [BOTTOM | SOUTH, pivot([180, 0, 1, 0])], [BOTTOM | EAST, pivot([-90, 0, 1, 0])],
      [TOP | NORTH, pivot([90, 1, 0, 0])], [TOP | WEST, pivot([180, 1, 0, 0], [90, 0, 1, 0])], [TOP | SOUTH, pivot([180, 1, 0, 0])],
      [TOP | EAST, pivot([180, 1, 0, 0], [-90, 0, 1, 0])], [SOUTH | WEST, pivot([-90, 1, 0, 0], [90, 0, 1, 0])], [NORTH | EAST, pivot([90, 1, 0, 0], [-90, 0, 1, 0])],
      [SOUTH | EAST, pivot([-90, 1, 0, 0], [-90, 0, 1, 0])], [NORTH | WEST, pivot([90, 1, 0, 0], [90, 0, 1, 0])]]);
    const channelConnects = (cell, dir) => {
      const other = cells.get(key(cell.wx + STEP[dir][0], cell.wy + STEP[dir][1], cell.wz + STEP[dir][2]));
      return !!other && other.machine === cell.machine && (other.block === cell.block || other.block === BRR + 'heat_exchanger_fluid_port');
    };
    function channel(builder, cell, place, look) {
      let flags = 0, count = 0;
      // The channel's shape follows its path in every view; a single layer still shows the pipe's direction.
      for (const [dir] of DIRS) if (channelConnects(cell, dir)) { flags |= BIT[dir]; count++; }
      const kind = CHANNELS[cell.block];
      if (count > 2) { builder.model(BRR + 'block/heat_exchanger/casing/corner', {}, place, { look, cell }); return; }
      const straight = count <= 1 || flags === (TOP | BOTTOM) || flags === (NORTH | SOUTH) || flags === (EAST | WEST);
      const model = BRR + 'block/heat_exchanger/' + kind + (straight ? '/connected_tb' : '/connected_bn');
      builder.model(model, {}, place.clone().multiply(ROTATIONS.get(flags) || new T.Matrix4()), { look, cell });
    }

    // Glass concave corners (ConnectedGlassModels): small border pieces where two glass edges meet without a diagonal.
    const RIGHT = { north: 'west', east: 'north', west: 'south', south: 'east', up: 'east', down: 'east' };
    const DOWN = { up: 'south', down: 'north', north: 'down', south: 'down', west: 'down', east: 'down' };
    const facePoint = (face, u, v) => ({
      north: [16 - u, 16 - v, 0], south: [u, 16 - v, 16], east: [16, 16 - v, 16 - u], west: [0, 16 - v, u], up: [u, 16, v], down: [u, 0, 16 - v]
    })[face].map(c => c / 16);
    function glassCorners(builder, cell, block, place, culled, look) {
      const prefix = M.glassPatches[block]; if (!prefix) return;
      const is = (x, y, z) => blockAtPos(x, y, z) === block;
      for (const [face, fx, fy, fz] of DIRS) {
        if (culled(face) || is(cell.wx + fx, cell.wy + fy, cell.wz + fz)) continue;
        const right = RIGHT[face], down = DOWN[face], edges = [OPPOSITE[right], right, OPPOSITE[down], down];
        let connected = 0, diagonals = 0;
        edges.forEach((e, i) => { if (is(cell.wx + STEP[e][0], cell.wy + STEP[e][1], cell.wz + STEP[e][2])) connected |= 1 << i; });
        for (let i = 0; i < 4; i++) {
          const a = STEP[edges[i & 1]], b = STEP[edges[2 + (i >> 1)]];
          if (is(cell.wx + a[0] + b[0], cell.wy + a[1] + b[1], cell.wz + a[2] + b[2])) diagonals |= 1 << i;
        }
        let mask = 0;
        if ((connected & 5) === 5 && !(diagonals & 1)) mask |= 1;
        if ((connected & 6) === 6 && !(diagonals & 2)) mask |= 2;
        if ((connected & 9) === 9 && !(diagonals & 4)) mask |= 4;
        if ((connected & 10) === 10 && !(diagonals & 8)) mask |= 8;
        for (let corner = 0; corner < 4; corner++) {
          if (!(mask & (1 << corner))) continue;
          const isRight = (corner & 1) !== 0, bottom = (corner & 2) !== 0;
          const u = isRight ? 13 : 0, sv = bottom ? 13 : 2, su = isRight ? 13 : 2, ou = isRight ? 14 : 0, ov = bottom ? 14 : 0;
          const horizontal = prefix + (bottom ? 'tlr' : 'blr'), vertical = prefix + (isRight ? 'tbl' : 'tbr');
          const piece = (sprite, u0, v0, u1, v1) => {
            const corners = [[u0, v0], [u0, v1], [u1, v1], [u1, v0]].map(([a, b]) => new T.Vector3(...facePoint(face, a, b)).applyMatrix4(place));
            builder.quad(sprite, look, corners, [[u0, v0], [u0, v1], [u1, v1], [u1, v0]].map(([a, b]) => [a / 16, 1 - b / 16]), { r: 1, g: 1, b: 1, a: 1 }, cell);
          };
          piece(horizontal, u, sv, u + 3, sv + 1); piece(horizontal, ou, ov, ou + 2, ov + 2); piece(vertical, su, ov, su + 1, ov + 2);
        }
      }
    }

    // Fluids inside the plant.
    const coolant = payload.mat && M.fluids[payload.mat] ? payload.mat : BRR + 'liquid_obsidian';
    const hotCoolant = HOT[coolant] || BRR + 'heated/liquid_obsidian';
    function fluidVolumes(builder, volumes, place, cell) {
      const joined = volumes.map(v => v.box);
      for (const volume of volumes) {
        const fluid = M.fluids[volume.fluid]; if (!fluid) continue;
        const c = fluid.c >>> 0, color = { r: ((c >>> 16) & 255) / 255, g: ((c >>> 8) & 255) / 255, b: (c & 255) / 255, a: (c >>> 24) / 255, shade: true };
        for (const face of fluidFaces(volume.box, joined, volume.hidden)) {
          const corner = i => {
            const order = face.positive ? i : (4 - i) % 4, point = [0, 0, 0];
            point[face.axis] = face.plane; point[(face.axis + 1) % 3] = order === 1 || order === 2 ? face.u1 : face.u0;
            point[(face.axis + 2) % 3] = order >= 2 ? face.v1 : face.v0; return point;
          };
          const points = [0, 1, 2, 3].map(corner);
          builder.quad(fluid.t, 'fluid', points.map(p => new T.Vector3(...p).applyMatrix4(place)),
            points.map(p => [p[(face.axis + 1) % 3], p[(face.axis + 2) % 3]]), color, cell);
        }
      }
    }
    function manifoldFluid(cell) {
      const height = machineOf(cell).size[1] - 2, index = cell.y - 1, volumes = [];
      for (const [fluid, heated] of [[coolant, false], [hotCoolant, true]]) {
        const [bottom, top] = columnSlice(FILL.cold, FILL.hot, index, height, heated);
        if (top <= bottom) continue;
        let hidden = 0;
        if (index > 0 && bottom <= EPS) hidden |= faceMask('down');
        if (index + 1 < height && top >= 1 - EPS) hidden |= faceMask('up');
        const inset = 1 / 16;
        // A visible surface on the block boundary would fight with the casing face there: keep it one pixel inside.
        const low = bottom <= EPS && !(hidden & faceMask('down')) ? 1 / 16 : bottom;
        const high = top >= 1 - EPS && !(hidden & faceMask('up')) ? 15 / 16 : top;
        volumes.push({ fluid, box: [inset, low, inset, 1 - inset, high, 1 - inset], hidden });
      }
      return volumes;
    }
    // Channel paths, walked from each circuit's inlet port like the heat exchanger controller does.
    const paths = new Map();
    for (const m of machines) {
      if (m.kind !== 'exchanger') continue;
      for (const [circuit, block, input, output] of [['hot', BRR + 'heat_exchanger_condenser_channel', hotCoolant, coolant],
        ['water', BRR + 'heat_exchanger_evaporator_channel', 'minecraft:water', BRR + 'steam']]) {
        const ports = m.layout.ports.filter(([role]) => (role === 'EXCHANGER_HOT_IN' || role === 'EXCHANGER_COLD_OUT') === (circuit === 'hot'))
          .sort((a, b) => (INLETS.has(b[0]) ? 1 : 0) - (INLETS.has(a[0]) ? 1 : 0));
        const channels = [...cells.values()].filter(c => c.machine === m.index && c.block === block);
        const at = (x, y, z) => { const c = cells.get(key(x, y, z)); return c && c.machine === m.index && c.block === block ? c : null; };
        const path = [], seen = new Set();
        for (const [, p] of ports) {
          const px = p[0] + m.offset[0], py = p[1] + m.offset[1], pz = p[2] + m.offset[2];
          let current = null, entry = null;
          for (const [dir, dx, dy, dz] of DIRS) { current = at(px + dx, py + dy, pz + dz); if (current) { entry = OPPOSITE[dir]; break; } }
          while (current && !seen.has(current)) {
            seen.add(current);
            const exit = DIRS.map(([d]) => d).find(d => d !== entry && channelConnects(current, d));
            if (!exit) break;
            path.push({ cell: current, entry, exit });
            current = at(current.wx + STEP[exit][0], current.wy + STEP[exit][1], current.wz + STEP[exit][2]); entry = OPPOSITE[exit];
          }
        }
        if (path.length !== channels.length) continue;
        path.forEach((step, index) => {
          const volumes = [];
          for (const [fluid, product] of [[input, false], [output, true]]) {
            const span = pathSpan(FILL.input, FILL.output, index, path.length, product);
            for (const box of pathBoxes(step.entry, step.exit, span)) {
              let hidden = 0;
              if (index > 0 && touches(box, step.entry)) hidden |= faceMask(step.entry);
              if (index + 1 < path.length && touches(box, step.exit)) hidden |= faceMask(step.exit);
              volumes.push({ fluid, box, hidden });
            }
          }
          paths.set(step.cell, volumes);
        });
      }
    }

    // Turbine rotor: the bearing that draws it is the top one, spinning about -Y (TurbineRotorRenderer).
    const rotors = [];
    for (const m of machines) {
      if (m.kind !== 'turbine') continue;
      const c = Math.trunc(m.size[0] / 2), h = m.size[1], t = turbine(payload);
      rotors.push({ machine: m.index, bearing: [m.offset[0] + c, m.offset[1] + h - 1, m.offset[2] + c], layers: h - 2, blades: t.blades, arm: t.arm,
        rpm: (payload.res || [])[4] || 0 });
    }
    const spinGroups = [];
    function rotor(builder, r) {
      const shaft = stateModels(BRR + 'turbine_rotor_shaft', { assembled: false, turbineshaftrotation: 'y' })[0];
      const blade = stateModels(BRR + 'turbine_rotor_blade', { assembled: false, turbineshaftrotation: 'y', blade_position: 0 })[0];
      for (let k = 1; k <= r.layers; k++) {
        const y = r.bearing[1] - k;
        if (layer > 0 && y !== layer - 1) continue;
        const lift = new T.Matrix4().makeTranslation(0, k, 0);
        builder.model(shaft.model, shaft, lift, {});
        if (r.layers - k >= r.blades) continue; // blades sit at the bottom of the shaft
        for (let i = 0; i < 4; i++) for (let j = 0; j < r.arm; j++) {
          const local = new T.Matrix4().makeTranslation(.5, .5, .5).multiply(new T.Matrix4().makeRotationY(180 * (i & 1) * DEG))
            .multiply(new T.Matrix4().makeRotationY(135 * (i & 2) * DEG)).multiply(new T.Matrix4().makeTranslation(-.5, -.5, -.5))
            .multiply(new T.Matrix4().makeTranslation(0, 0, -(j + 1)))
            .multiply(new T.Matrix4().makeTranslation(.5, .5, .5)).multiply(new T.Matrix4().makeRotationZ(Math.PI)).multiply(new T.Matrix4().makeTranslation(-.5, -.5, -.5));
          builder.model(blade.model, blade, lift.clone().multiply(local), {});
        }
      }
    }

    // Steam films behind the turbine's windows (SteamWindowMesh), seen from outside through the glass.
    function steamFilms(builder, m) {
      const [w, h, d] = m.size, interior = [1, 1, 1, w - 1, h - 1, d - 1], glass = [];
      for (const cell of cells.values()) if (cell.machine === m.index && blockAt(cell) === BRR + 'turbine_glass' && (layer === 0 || cell.wy === layer - 1)) glass.push([cell.x, cell.y, cell.z]);
      const place = new T.Matrix4().makeTranslation(...m.offset);
      for (let axis = 0; axis < 3; axis++) for (const positive of [false, true]) {
        const u = (axis + 1) % 3, v = (axis + 2) % 3, wall = positive ? interior[axis + 3] : interior[axis] - 1;
        const plane = positive ? interior[axis + 3] - .002 : interior[axis] + .002;
        for (const g of glass) {
          if (g[axis] !== wall || g[u] < interior[u] || g[u] + 1 > interior[u + 3] || g[v] < interior[v] || g[v] + 1 > interior[v + 3]) continue;
          const points = [0, 1, 2, 3].map(i => {
            const order = positive ? i : (4 - i) % 4, p = [0, 0, 0];
            p[axis] = plane; p[u] = g[u] + (order === 1 || order === 2 ? 1 : 0); p[v] = g[v] + (order >= 2 ? 1 : 0); return p;
          });
          const mod4 = n => ((n % 4) + 4) % 4;
          const uvs = points.map(p => {
            // Seamless 4 x 4 block tiles; the vertical texture axis follows world Y on either wall orientation.
            let a = (mod4(g[u]) + p[u] - g[u]) / 4, b = (mod4(g[v]) + p[v] - g[v]) / 4;
            if (axis === 0) [a, b] = [b, a];
            return [a, 1 - b];
          });
          builder.quad(BRR + 'effect/turbine_steam', 'steam', points.map(p => new T.Vector3(...p).applyMatrix4(place)), uvs,
            { r: 245 / 255, g: 248 / 255, b: 250 / 255, a: 32 / 255, shade: false });
        }
      }
    }

    // ------------------------------------------------------------ build and rebuild
    let meshes = [];
    const ports = new T.Group(); world.add(ports);
    plant.machines.forEach(({ layout, offset }, machineIndex) => layout.ports.forEach(([role, p]) => {
      const edges = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.06, 1.06, 1.06)), new T.LineBasicMaterial({ color: INLETS.has(role) ? 0x52d97a : 0xf0a03c }));
      edges.position.set(p[0] + offset[0] + .5, p[1] + offset[1] + .5, p[2] + offset[2] + .5); edges.userData = { y: p[1] + offset[1], machine: machineIndex }; ports.add(edges);
    }));

    function rebuild() {
      for (const mesh of meshes) { mesh.parent.remove(mesh); mesh.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
      meshes = []; spinGroups.length = 0;
      const whole = layer === 0, builder = new Builder(materialFor);
      const shown = new Map();
      for (const [k, cell] of cells) if (visible(cell)) shown.set(k, cell);
      const counts = machines.map(m => ({ kind: m.kind, size: m.size, blocks: [] }));
      for (const cell of cells.values()) if (!ROTOR.has(cell.block)) counts[cell.machine].blocks.push(blockAt(cell)); else counts[cell.machine].blocks.push(cell.block);
      for (const cell of shown.values()) {
        const block = blockAt(cell);
        if (ROTOR.has(block)) continue;
        const place = new T.Matrix4().makeTranslation(cell.wx, cell.wy, cell.wz);
        const fade = casingMode === 'faded' && (CASINGS.has(block) || GLASS.has(block)) && isShell(cell);
        const look = fade ? 'fade' : '';
        const cull = dir => {
          const other = shown.get(key(cell.wx + STEP[dir][0], cell.wy + STEP[dir][1], cell.wz + STEP[dir][2]));
          if (!other) return false;
          const otherBlock = blockAt(other);
          if (otherBlock === block) return true;
          if (SEE_THROUGH.has(otherBlock) || ROTOR.has(otherBlock)) return false;
          if (casingMode !== 'solid' && (CASINGS.has(otherBlock) || GLASS.has(otherBlock)) && isShell(other)) return false;
          return true;
        };
        if (CHANNELS[block]) { channel(builder, cell, place, look); }
        else if (block === BRR + 'reactor_fuel_rod') {
          const p = props(cell, block, whole);
          const neighbor = dy => { const o = whole ? cells.get(key(cell.wx, cell.wy + dy, cell.wz)) : null; return o && o.block === block ? props(o, block, true) : null; };
          const above = neighbor(1), below = neighbor(-1);
          let mask = (above ? 1 : 0) | (below ? 2 : 0);
          if (above && p.fuel_level === 16 && above.fuel_level > 0) mask |= 4;
          if (below && p.fuel_level > 0 && below.fuel_level === 16) mask |= 8;
          if (above && p.waste_level === 16 && above.waste_level > 0) mask |= 16;
          if (below && p.waste_level > 0 && below.waste_level === 16) mask |= 32;
          const skip = (face, data) => {
            if (face !== 'up' && face !== 'down') return false;
            const up = face === 'up', sprite = data.t.split(':')[1];
            const flag = sprite === 'block/reactor/fuel_rod/end' ? (up ? 1 : 2) : sprite === 'block/fluid/liquid_uranium_still' ? (up ? 4 : 8)
              : sprite === 'block/fluid/fluid_cyanite_still' ? (up ? 16 : 32) : 0;
            return (mask & flag) !== 0;
          };
          // A liquid surface left at the rod's top would fight with its end cap: one pixel lower, as the coolant.
          const clampFluid = sprite => sprite.includes('liquid_uranium') ? { top: !(mask & 4), bottom: !(mask & 8) }
            : sprite.includes('fluid_cyanite') ? { top: !(mask & 16), bottom: !(mask & 32) } : null;
          for (const variant of stateModels(block, p)) builder.model(variant.model, variant, place, { look, cull, skip, cell, clampFluid });
        } else {
          for (const variant of stateModels(block, props(cell, block, whole))) builder.model(variant.model, variant, place, { look, cull, cell });
          if (GLASS.has(block) && whole) glassCorners(builder, cell, block, place, cull, fade ? 'patchfade' : 'patch');
        }
        // A single layer shows only the blocks, empty, so they are easy to count.
        if (whole && block === BRR + 'reactor_manifold') fluidVolumes(builder, manifoldFluid(cell), place, cell);
        if (whole && paths.has(cell)) fluidVolumes(builder, paths.get(cell), place, cell);
      }
      if (whole) for (const m of machines) if (m.kind === 'turbine' && (machineFilter < 0 || machineFilter === m.index)) steamFilms(builder, m);
      for (const mesh of builder.meshes()) { world.add(mesh); meshes.push(mesh); }
      for (const r of rotors) {
        if (machineFilter >= 0 && machineFilter !== r.machine) continue;
        const parts = new Builder(materialFor); rotor(parts, r);
        // pose = T(bearing) * Rz(180) about the centre * Ry(angle) about the centre * parts
        const fixed = new T.Group(); fixed.position.set(r.bearing[0] + .5, r.bearing[1] + .5, r.bearing[2] + .5); fixed.rotation.z = Math.PI;
        const spin = new T.Group(); fixed.add(spin); spin.userData.rpm = r.rpm;
        for (const mesh of parts.meshes()) { mesh.position.set(-.5, -.5, -.5); spin.add(mesh); }
        world.add(fixed); meshes.push(fixed); spinGroups.push(spin);
      }
      ports.children.forEach(edge => { edge.visible = (layer === 0 || edge.userData.y === layer - 1) && (machineFilter < 0 || edge.userData.machine === machineFilter); });
      materials(counts);
    }

    // ------------------------------------------------------------ camera and controls
    const overview = Math.max(size.x, size.y, size.z) * 1.9 + 8;
    let theta = -2.4, phi = 1.0, radius = overview;
    const target = new T.Vector3();
    function moveCamera() {
      phi = Math.min(Math.PI - .05, Math.max(.05, phi)); radius = Math.min(600, Math.max(3, radius));
      camera.position.set(target.x + radius * Math.sin(phi) * Math.cos(theta), target.y + radius * Math.cos(phi), target.z + radius * Math.sin(phi) * Math.sin(theta));
      camera.lookAt(target);
    }
    function resize() { const w = canvasHost.clientWidth, h = canvasHost.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); }
    let last = performance.now(), angle = 0, clock = 0, playing = true;
    renderer.setAnimationLoop(now => {
      const seconds = Math.min(.25, (now - last) / 1000); last = now;
      const ticks = now / 50;
      if (playing) {
        clock += seconds * 20; // game ticks
        for (const a of animated) {
          let at = clock % a.total, frame = a.list[0][0];
          for (const [index, time] of a.list) { if (at < time) { frame = index; break; } at -= time; }
          a.map.offset.y = 1 - (frame % a.frames + 1) / a.frames;
        }
        const steam = textures.get(BRR + 'effect/turbine_steam');
        if (steam) steam.offset.y = 1 - (Math.floor(clock / 4) % 64 + 1) / 64;
        // The rotor turns only in the assembled view; a single layer shows each blade at rest.
        if (layer === 0) angle = (angle + (spinGroups[0]?.userData.rpm || 0) / 10 * seconds / 60 * 360) % 360;
      }
      for (const spin of spinGroups) spin.rotation.y = layer === 0 ? angle * DEG : 0;
      renderer.render(scene, camera);
    });
    const canvas = renderer.domElement, pointers = new Map(); let distance = 0, moved = 0;
    canvas.addEventListener('pointerdown', e => { pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button }); canvas.setPointerCapture(e.pointerId); distance = 0; moved = 0; });
    canvas.addEventListener('pointermove', e => {
      const last = pointers.get(e.pointerId); if (!last) return;
      moved += Math.abs(e.clientX - last.x) + Math.abs(e.clientY - last.y);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]; const now = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance) radius *= distance / Math.max(1, now); distance = now;
      } else if (last.button === 2 || e.shiftKey) {
        const right = new T.Vector3().subVectors(camera.position, target).cross(camera.up).normalize();
        target.addScaledVector(right, (e.clientX - last.x) * radius * .0016); target.y += (e.clientY - last.y) * radius * .0016;
      } else { theta += (e.clientX - last.x) * .008; phi -= (e.clientY - last.y) * .008; }
      last.x = e.clientX; last.y = e.clientY; moveCamera();
    });
    const raycaster = new T.Raycaster();
    const release = e => {
      const pointer = pointers.get(e.pointerId); pointers.delete(e.pointerId); distance = 0;
      if (!pointer || pointer.button !== 0 || moved > 6 || e.type !== 'pointerup') return;
      switchWall(e.clientX, e.clientY);
    };
    /** A click on a wall switches that block between casing and glass. */
    function switchWall(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      scene.updateMatrixWorld(true); camera.updateMatrixWorld();
      raycaster.setFromCamera(new T.Vector2((clientX - rect.left) / rect.width * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), camera);
      const hit = raycaster.intersectObjects(meshes.filter(m => m.isMesh), false)[0];
      if (!hit) return null;
      const p = hit.point.clone().sub(world.position).addScaledVector(hit.face.normal, -.01).floor();
      const cell = cells.get(key(p.x, p.y, p.z));
      if (!cell || !CASINGS.has(cell.block) || !isWall(cell)) return null;
      const k = key(cell.wx, cell.wy, cell.wz); switched.has(k) ? switched.delete(k) : switched.add(k); rebuild();
      return k;
    }
    canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('wheel', e => { e.preventDefault(); radius *= Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * .0015); moveCamera(); }, { passive: false });

    const machineBar = root.querySelector('#plant-machines'), layerInput = root.querySelector('#plant-layer'), layerLabel = root.querySelector('#plant-layer-label');
    const buttons = [{ label: t('brr.machine.all'), index: -1 }, ...plant.machines.map((m, index) => ({ label: t('brr.machine.' + m.layout.kind), index }))];
    for (const item of buttons) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = item.label; button.setAttribute('aria-pressed', String(item.index === -1));
      button.addEventListener('click', () => {
        machineFilter = item.index; machineBar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
        if (item.index >= 0) {
          const m = plant.machines[item.index];
          target.set(m.offset[0] + m.layout.size[0] / 2 - center.x, m.offset[1] + m.layout.size[1] / 2 - center.y, m.offset[2] + m.layout.size[2] / 2 - center.z);
          radius = Math.max(...m.layout.size) * 2.2 + 6;
        } else { target.set(0, 0, 0); radius = overview; }
        layerRange(); moveCamera();
      });
      machineBar.append(button);
    }
    // The layer slider covers the whole plant, or only the machine being shown.
    const layerCount = () => machineFilter < 0 ? maxY + 1 : machines[machineFilter].size[1];
    const showLayer = () => { layer = Number(layerInput.value); layerLabel.textContent = layer === 0 ? t('brr.all_layers') : t('brr.layer_n', { n: layer, total: layerCount() }); rebuild(); };
    const layerRange = () => { layerInput.max = String(layerCount()); if (Number(layerInput.value) > layerCount()) layerInput.value = String(layerCount()); showLayer(); };
    layerInput.max = String(layerCount());
    layerInput.addEventListener('input', showLayer);
    root.querySelectorAll('[data-casing]').forEach(button => button.addEventListener('click', () => {
      casingMode = button.dataset.casing; root.querySelectorAll('[data-casing]').forEach(b => b.setAttribute('aria-pressed', String(b === button))); rebuild();
    }));
    root.querySelectorAll('[data-walls]').forEach(button => button.addEventListener('click', () => {
      glassWalls = button.dataset.walls === 'glass'; switched.clear();
      root.querySelectorAll('[data-walls]').forEach(b => b.setAttribute('aria-pressed', String(b === button))); rebuild();
    }));
    const play = root.querySelector('#plant-animation');
    const showPlay = () => {
      play.setAttribute('aria-pressed', String(playing));
      play.querySelector('span').textContent = playing ? '❚❚' : '▶';
      play.querySelector('b').textContent = t(playing ? 'ui.pause_animation' : 'ui.play_animation');
    };
    play.addEventListener('click', () => { playing = !playing; showPlay(); });
    showPlay();
    new ResizeObserver(resize).observe(canvasHost);
    showLayer(); resize(); moveCamera();
  }

  addEventListener('DOMContentLoaded', start);
  // Another build pasted in the same tab: start over with the new link.
  addEventListener('hashchange', () => location.reload());
})();
