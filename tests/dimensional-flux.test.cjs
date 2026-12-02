const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const en = JSON.parse(read('i18n/en.json')), pt = JSON.parse(read('i18n/pt.json'));
function dataRuntime(lang='en') {
  const ctx = { window: {}, AbortController };
  ctx.window.DFM_I18N = { t: key => (lang==='pt'?pt:en).messages[key] ?? en.messages[key] ?? key };
  for (const name of ['dimensional-flux-assets.js','localize-data.js']) vm.runInNewContext(read(name),ctx);
  return ctx;
}
function viewerRuntime() {
  const ctx=dataRuntime();
  vm.runInNewContext(read('vendor/three.js'),ctx);
  vm.runInNewContext(read('flux-motion.js'),ctx);
  vm.runInNewContext(read('flux-particles.js'),ctx);
  vm.runInNewContext(read('flux-tesla-arcs.js'),ctx);
  vm.runInNewContext(read('viewer.js'),ctx);
  for(const [id,entry] of Object.entries(ctx.window.DFM_DATA.textures)) {
    const png=Buffer.from(entry.src.split(',')[1],'base64');
    const width=entry.meta?.width||png.readUInt32BE(16),height=entry.meta?.height||(entry.meta?width:png.readUInt32BE(20));
    ctx.window.DFMViewer.textures.set(id,{name:entry.name,tex:new ctx.window.THREE.Texture({width,height})});
  }
  return ctx.window;
}
test('both languages resolve every Flux entry without replacing the Miner catalog',()=>{
  for(const lang of ['en','pt']){
    const ctx=dataRuntime(lang),data=ctx.window.DFM_DATA;
    assert.equal(data.catalog.length,9);assert.equal(data.namespace,'dimensionalflux');
    for(const id of ['creative_dimensional_battery','dimensional_core','dimensional_flux_shard'])assert.ok(!data.catalog.some(a=>a.id===id));
    assert.ok(!JSON.stringify(data.catalog).includes('i18n:'));
    assert.equal(data.catalog[0].name,lang==='en'?'Dimensional Controller':'Controlador Dimensional');
    const miner={window:{}};vm.runInNewContext(read('assets.js'),miner);
    assert.equal(miner.window.DFM_DATA.catalog.filter(a=>a.listed!==false).length,19);
  }
});
test('all shipped Flux states build with real Three.js geometry and embedded textures',()=>{
  const w=viewerRuntime(),T=w.THREE;
  for(const asset of w.DFM_DATA.catalog){
    assert.ok(fs.existsSync(path.join(root,'images/dimensional-flux',asset.id+'.png')));
    for(const state of asset.states){
      const built=w.DFMViewer.build(asset,state);built.animate(0);built.animate(.37);
      let faces=0;built.root.traverse(node=>{if(node.isMesh&&node.parent.name!=='tesla_arcs'){faces++;const g=node.geometry;
        assert.equal(g.attributes.position.count,g.attributes.normal.count);
        assert.equal(g.attributes.position.count,g.attributes.uv.count);
        assert.ok(Array.from(g.attributes.position.array).every(Number.isFinite));
        assert.ok(node.material.map);
      }});assert.ok(faces>0,asset.id+' '+state);
      const size=new T.Box3().setFromObject(built.root).getSize(new T.Vector3());
      assert.ok(size.x>0&&size.y>0&&size.z>0&&size.y<2.1,asset.id);
      for(const m of built.ownedMaterials||[])m.dispose();
    }
  }
});
test('floating parts move around the native pivots and stop in offline or inactive states',()=>{
  const w=viewerRuntime();
  for(const id of ['dimensional_controller','dimensional_battery','tesla_broadcaster','dimensional_configurator','dimensional_receiver']){
    const a=w.DFM_DATA.catalog.find(a=>a.id===id),on=w.DFMViewer.build(a,a.defaultState||'active'),pivot=on.root.children.at(-1);
    on.animate(0);const before=pivot.rotation.toArray().slice(0,3);
    const samples=id==='dimensional_receiver'?[.5,1,1.5,2,3,5]:[.37];let moved=false;
    for(const time of samples){on.animate(time);if(pivot.rotation.toArray().slice(0,3).some((v,i)=>Math.abs(v-before[i])>1e-8))moved=true;}
    assert.ok(moved,id);
    const state=a.states.includes('off')?'off':'idle',off=w.DFMViewer.build(a,state),still=off.root.children.at(-1);
    off.animate(0);const initial=still.rotation.toArray().slice(0,3);off.animate(.37);
    assert.deepEqual(still.rotation.toArray().slice(0,3),initial,id+' '+state);
    assert.equal(pivot.position.x,a.flux.pivot[0]);assert.equal(pivot.position.z,a.flux.pivot[2]);
  }
});
test('Flux pages use their own assets and the Flux guide has its own data',()=>{
  const home=read('dimensional-flux.html'),guide=read('dimensional-flux-guia.html');
  assert.match(home,/data-mod="flux"/);assert.match(home,/dimensional-flux-assets\.js/);assert.doesNotMatch(home,/src="assets\.js/);
  assert.match(home,/dimensional-flux-info\.js/);assert.match(home,/projects\/1785520/);assert.match(home,/mod\/ufMZiRnE/);
  assert.match(guide,/dimensional-flux-guide-data\.js/);assert.match(guide,/id="guide-reader"/);assert.doesNotMatch(guide,/src="(?:guide-data|assets|guide-references|guide-icons)\.js/);
  for(const file of ['index.html','guia.html','dimensional-flux.html','dimensional-flux-guia.html'])assert.match(read(file),/mod-navigation\.js/);
});
test('configurator glass retains alpha blending and does not write opaque depth',()=>{
  const w=viewerRuntime(),asset=w.DFM_DATA.catalog.find(a=>a.id==='dimensional_configurator');
  for(const state of asset.states){let panes=0;const built=w.DFMViewer.build(asset,state);
    built.root.traverse(node=>{if(node.isMesh&&node.material.transparent){panes++;assert.equal(node.material.depthWrite,false);assert.equal(node.material.side,w.THREE.DoubleSide);assert.equal(node.renderOrder,2);}});
    assert.ok(panes>0,state+' must have transparent glass');
  }
});
test('network color affects only tinted parts, stays neutral offline and persists independently of geometry',()=>{
  const w=viewerRuntime(),a=w.DFM_DATA.catalog.find(a=>a.id==='dimensional_controller');
  const on=w.DFMViewer.build(a,'active'),before=[];on.root.traverse(n=>{if(n.isMesh&&!n.userData.networkTint)before.push([n.material,n.material.color.getHexString()]);});
  on.setNetworkColor('#f08a24');let colored=0;on.root.traverse(n=>{if(n.isMesh&&n.userData.networkTint){colored++;assert.equal(n.material.color.getHexString(),'f08a24');}});assert.ok(colored>0);
  before.forEach(([mat,color])=>assert.equal(mat.color.getHexString(),color));
  const off=w.DFMViewer.build(a,'off');off.setNetworkColor('#f08a24');off.root.traverse(n=>{if(n.isMesh&&n.userData.networkTint)assert.equal(n.material.color.getHexString(),'8f8f97');});
});
test('battery charge gauge follows the direction of transfer and remains steady while idle',()=>{
  const w=viewerRuntime(),a=w.DFM_DATA.catalog.find(a=>a.id==='dimensional_battery');
  assert.deepEqual(Array.from(a.states),['off','idle','charging','discharging']);
  for(const state of ['charging','discharging']){
    const model=w.DFMViewer.build(a,state),bars=model.root.children.filter(n=>n.name.startsWith('charge_'));
    assert.equal(bars.length,8);
    for(const [time,step] of [[0,0],[1.7,3],[4.6,8],[5.1,0]]){
      const count=state==='charging'?step:8-step;
      model.animate(time);
      bars.forEach((bar,i)=>assert.equal(bar.visible,i<count));
    }
  }
  const idle=w.DFMViewer.build(a,'idle');idle.animate(1.7);assert.equal(idle.root.children.filter(n=>n.name.startsWith('charge_')&&n.visible).length,8);
});
test('every corner of the Tesla crown takes the same selected network color',()=>{
  const w=viewerRuntime(),asset=w.DFM_DATA.catalog.find(a=>a.id==='tesla_broadcaster');
  for(const state of asset.states){
    const model=w.DFMViewer.build(asset,state),corners=new Set();
    model.setNetworkColor('#f08a24');
    model.root.traverse(node=>{
      if(!node.userData.networkTint)return;
      assert.equal(node.material.color.getHexString(),'f08a24');
      const position=node.geometry.attributes.position;
      for(let i=0;i<position.count;i++){
        if(position.getY(i)>=23.25/16)corners.add(`${position.getX(i)>.5},${position.getZ(i)>.5}`);
      }
    });
    assert.equal(corners.size,4,state);
  }
});
test('receiver servo has full side turns, held poses and smooth transitions rather than continuous oscillation',()=>{
  const ctx={window:{}};vm.runInNewContext(read('flux-motion.js'),ctx);const servo=ctx.window.DF_FLUX_MOTION.receiver();
  let previous=servo.sample(0),held=0,maxYaw=0,maxRoll=0,maxJump=0;
  for(let i=1;i<=2400;i++){const pose=servo.sample(i/40);if(pose.every((v,j)=>Math.abs(v-previous[j])<1e-8))held++;maxYaw=Math.max(maxYaw,Math.abs(pose[0]));maxRoll=Math.max(maxRoll,Math.abs(pose[2]));maxJump=Math.max(maxJump,...pose.map((v,j)=>Math.abs(v-previous[j])));previous=pose;}
  assert.ok(maxYaw>=18&&maxRoll>=8);assert.ok(held>1200,'servos hold poses between moves');assert.ok(maxJump<20,'moves interpolate without snapping');
});
test('Emitter and Receiver expose an offline state with neutral corners and no particles',()=>{
  const w=viewerRuntime();
  for(const id of ['dimensional_emitter','dimensional_receiver']){
    const a=w.DFM_DATA.catalog.find(a=>a.id===id);assert.deepEqual(Array.from(a.states),['off','idle','active']);
    assert.equal(a.stateLabels.off,'Disconnected');const off=w.DFMViewer.build(a,'off');
    off.setNetworkColor('#ff8000');off.animate(2);
    off.root.traverse(n=>{if(n.isMesh&&n.userData.networkTint)assert.equal(n.material.color.getHexString(),'8f8f97');});
    assert.equal(off.particles.liveCount,0);assert.equal(off.particles.points.visible,false);
  }
});
test('all five energy devices have bounded particles, and disabling them leaves their motion running',()=>{
  const w=viewerRuntime();
  for(const id of ['dimensional_emitter','dimensional_receiver','dimensional_controller','dimensional_battery','tesla_broadcaster']){
    const a=w.DFM_DATA.catalog.find(a=>a.id===id),m=w.DFMViewer.build(a,a.defaultState||'active');m.animate(2.25);
    assert.ok(m.particles.liveCount>0&&m.particles.liveCount<=64,id);
    assert.equal(m.particles.points.geometry.attributes.position.count,64);assert.equal(m.particles.material.depthWrite,false);
    assert.ok(Array.from(m.particles.geometry.attributes.position.array).every(Number.isFinite));
    const bounds=new w.THREE.Box3().setFromObject(m.root).getSize(new w.THREE.Vector3());assert.ok(bounds.y<2.1);
    m.setParticlesEnabled(false);m.animate(3.5);assert.equal(m.particles.liveCount,0);assert.equal(m.particles.points.visible,false);
    assert.ok(m.particles.geometry.attributes.aSize.array.every(n=>n===0));
    if(id==='dimensional_battery')assert.equal(m.root.children.filter(n=>n.name.startsWith('charge_')&&n.visible).length,6);
    m.setParticlesEnabled(true);m.animate(4);assert.ok(m.particles.liveCount>0);assert.equal(m.particles.points.visible,true);
    assert.ok(m.ownedGeometries.includes(m.particles.geometry));assert.ok(m.ownedMaterials.includes(m.particles.material));
  }
});
test('particle settings follow the game state and unsupported objects have none',()=>{
  const w=viewerRuntime();
  for(const id of ['dimensional_emitter','dimensional_receiver','tesla_broadcaster','dimensional_battery']){
    const a=w.DFM_DATA.catalog.find(a=>a.id===id),m=w.DFMViewer.build(a,'idle');m.animate(3);assert.equal(m.particles.liveCount,0);
  }
  for(const id of ['dimensional_controller']){
    const a=w.DFM_DATA.catalog.find(a=>a.id===id),m=w.DFMViewer.build(a,'idle');m.animate(3);assert.ok(m.particles.liveCount>0);
  }
  const wand=w.DFMViewer.build(w.DFM_DATA.catalog.find(a=>a.id==='dimensional_configurator'),'active');assert.equal(wand.particles,null);
  const atlas=w.DFM_DATA.particles;assert.equal(atlas.portalFrames.length,8);assert.equal(atlas.sparkFrames.length,8);assert.ok(w.DFM_DATA.textures[atlas.texture].src.startsWith('data:image/png;base64,'));
});
test('portal particles preserve device-specific travel directions',()=>{
  const w=viewerRuntime(),make=id=>w.DFMViewer.build(w.DFM_DATA.catalog.find(a=>a.id===id),'active');
  const emitter=make('dimensional_emitter');emitter.animate(1);let high=false;const p=emitter.particles.geometry.attributes.position.array,s=emitter.particles.geometry.attributes.aSize.array;
  for(let i=0;i<s.length;i++)if(s[i]>0){assert.ok(p[i*3+1]>=.5);assert.ok(p[i*3+2]<=.5-3.5/16+.001);if(p[i*3+1]>.8)high=true;}assert.ok(high);
  for(const state of ['charging','discharging']){
    const asset=w.DFM_DATA.catalog.find(a=>a.id==='dimensional_battery'),battery=w.DFMViewer.build(asset,state);
    battery.animate(.08);
    const {position,aSize}=battery.particles.geometry.attributes,earlier=position.getY(0);
    assert.ok(aSize.getX(0)>0);
    battery.animate(.11);
    assert.ok(state==='charging'?position.getY(0)<earlier:position.getY(0)>earlier);
  }
});
test('Tesla arcs grow from the crown, fade, and obey the particle switch',()=>{
  const w=viewerRuntime(),asset=w.DFM_DATA.catalog.find(a=>a.id==='tesla_broadcaster');
  const model=w.DFMViewer.build(asset,'active'),arcs=model.root.getObjectByName('tesla_arcs');
  assert.equal(arcs.visible,false);
  model.animate(.35);
  assert.equal(arcs.visible,true);
  const [,core]=arcs.children,initial=core.geometry.drawRange.count;
  const position=core.geometry.attributes.position;
  assert.ok(Math.abs((position.getX(0)+position.getX(1))/2-.5)<=6.5/16);
  assert.ok(Math.abs((position.getY(0)+position.getY(1))/2-25.5/16)<1e-6);
  model.animate(.5);
  assert.ok(core.geometry.drawRange.count>initial);
  assert.ok(model.ownedGeometries.includes(core.geometry));
  model.animate(.76);
  assert.equal(arcs.visible,false);
  model.animate(2.5);
  assert.equal(arcs.visible,true);
  model.setParticlesEnabled(false);
  assert.equal(arcs.visible,false);
  model.animate(4);
  assert.equal(arcs.visible,false);
  assert.equal(w.DFMViewer.build(asset,'idle').root.getObjectByName('tesla_arcs'),undefined);
});
test('the Configurator wrench rotates and cycles tint independently of the network color',()=>{
  const w=viewerRuntime(),asset=w.DFM_DATA.catalog.find(a=>a.id==='dimensional_configurator');
  const model=w.DFMViewer.build(asset,'wrench'),tints=[];
  model.root.traverse(node=>{if(node.userData.networkTint)tints.push(node.material.color);});
  assert.ok(tints.length>0);
  model.animate(0);
  assert.equal(tints[0].getHexString(),'ff2626');
  model.setNetworkColor('#ffffff');
  assert.equal(tints[0].getHexString(),'ff2626');
  model.animate(2);
  assert.equal(tints[0].getHexString(),'26ff26');
  assert.ok(model.root.children.at(-1).rotation.y>0);
  model.animate(6);
  assert.equal(tints[0].getHexString(),'ff2626');
});
test('new page and navigation translation keys exist in both languages',()=>{
  for(const file of ['dimensional-flux.html','dimensional-flux-guia.html','mod-navigation.js']){
    const source=read(file),matches=[...source.matchAll(/i18n:([\w.:-]+)-->/g),...source.matchAll(/data-i18n(?:-[\w-]+)?="([\w.:-]+)"/g)];
    for(const [,key] of matches){assert.ok(en.messages[key]!==undefined,file+' '+key);assert.ok(pt.messages[key]!==undefined,file+' '+key);}
  }
});

function navigation(mod='flux',guide=false){
  let doc;
  class Element {
    constructor(tag){this.tagName=tag;this.children=[];this.events={};this.attrs={};this.hidden=false;this._text='';this.classes=new Set();this.classList={contains:x=>this.classes.has(x),toggle:(x,on)=>on?this.classes.add(x):this.classes.delete(x)};}
    set textContent(v){this._text=v;this.children=[];}get textContent(){return this._text+this.children.map(x=>typeof x==='string'?x:x.textContent).join('');}
    append(...nodes){for(const node of nodes){this.children.push(node);if(typeof node!=='string')node.parent=this;}}
    replaceWith(node){const i=this.parent.children.indexOf(this);this.parent.children[i]=node;node.parent=this.parent;}
    setAttribute(k,v){this.attrs[k]=v;}getAttribute(k){return this.attrs[k];}
    contains(node){return this===node||this.children.some(child=>typeof child!=='string'&&child.contains(node));}
    addEventListener(name,fn){(this.events[name]??=[]).push(fn);}emit(name,event={}){for(const fn of this.events[name]||[])fn({preventDefault(){},stopPropagation(){},...event});}
    focus(){doc.activeElement=this;}
  }
  const body=new Element('body');body.dataset={mod};if(guide)body.classes.add('guide-page');
  const nav=new Element('nav');nav.append(...Array.from({length:4},()=>new Element('a')));
  doc=new Element('document');doc.body=body;doc.activeElement=body;doc.createElement=tag=>new Element(tag);doc.querySelector=()=>nav;
  vm.runInNewContext(read('mod-navigation.js'),{window:{DFM_I18N:{lang:'pt',t:key=>pt.messages[key]}},document:doc,location:{href:'http://localhost/showcase/dimensional-flux.html?lang=pt'},URL});
  return {doc,nav,explore:nav.children[0],guides:nav.children[2]};
}
test('mod menus open on hover and preserve the locale and selected page',()=>{
  const {explore,guides}=navigation(),[button,panel]=explore.children;
  assert.equal(panel.hidden,true);explore.emit('pointerenter',{pointerType:'mouse'});
  assert.equal(panel.hidden,false);assert.equal(button.getAttribute('aria-expanded'),'true');
  assert.match(panel.children[1].href,/dimensional-flux\.html\?lang=pt$/);assert.equal(panel.children[1].getAttribute('aria-current'),'page');
  assert.match(guides.children[1].children[1].href,/dimensional-flux-guia\.html\?lang=pt$/);
  assert.equal(guides.children[1].children[1].textContent,'Dimensional Flux');
  explore.emit('pointerleave',{pointerType:'mouse'});assert.equal(panel.hidden,true);
});
test('mod menus support keyboard, Escape, touch and outside clicks',()=>{
  const {doc,explore,guides}=navigation(),[button,panel]=explore.children;
  explore.emit('pointerenter',{pointerType:'touch'});assert.equal(panel.hidden,true);
  button.emit('keydown',{key:'ArrowDown'});assert.equal(doc.activeElement,panel.children[0]);
  panel.emit('keydown',{key:'ArrowUp'});assert.equal(doc.activeElement,panel.children[panel.children.length-1]);
  panel.emit('keydown',{key:'Escape'});assert.equal(panel.hidden,true);assert.equal(doc.activeElement,button);
  button.emit('click');assert.equal(panel.hidden,false);
  guides.children[0].emit('click');assert.equal(panel.hidden,true);assert.equal(guides.children[1].hidden,false);
  doc.emit('pointerdown',{target:doc.body});assert.equal(guides.children[1].hidden,true);
});
test('Flux guide follows the in-game book: 12 chapters, localized texts, recipes and catalog links',()=>{
  const chapters=['start','materials','networks','emitter','receiver','transfer','battery','controller','tesla','configurator','monitoring','trouble'];
  for(const lang of ['en','pt']){
    const ctx=dataRuntime(lang);vm.runInNewContext(read('dimensional-flux-guide-data.js'),ctx);vm.runInNewContext(read('localize-data.js'),ctx);
    const guide=ctx.window.DFM_GUIDE;
    assert.equal(guide.chapters.map(c=>c.id).join(),chapters.join());
    const shown=[...guide.chapters.flatMap(c=>[c.title,...c.blocks.map(b=>b.text).filter(Boolean)]),...Object.values(guide.names),...Object.values(ctx.window.DFM_REFERENCES.names),...Object.values(guide.tables).flatMap(t=>[...t.headers,...t.rows.flat()]).filter(v=>typeof v==='string')];
    for(const value of shown)assert.doesNotMatch(value,/^(?:i18n:|guide\.|flux\.)/,lang+' '+value);
    for(const block of guide.chapters.flatMap(c=>c.blocks)){
      if(block.type==='recipe'){const r=guide.recipes[block.id];assert.ok(r,block.id);assert.ok(ctx.window.DFM_ICONS[r.result.id],r.result.id);}
      if(block.url)assert.match(block.url,/^https:\/\/www\.curseforge\.com\/minecraft\/mc-mods\//);
    }
    for(const asset of ctx.window.DFM_DATA.catalog)assert.ok(chapters.includes(asset.guide),asset.id);
  }
  assert.match(pt.messages['guide.dimensionalflux.battery.about'],/energia/);
});
