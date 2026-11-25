const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
function runtime(){
  const ctx={window:{DFM_I18N:{t:key=>key}},AbortController};
  for(const file of ['vendor/three.js','assets.js','viewer.js'])vm.runInNewContext(read(file),ctx);
  const w=ctx.window;
  for(const [id,def]of Object.entries(w.DFM_DATA.textures)){
    const png=Buffer.from(def.src.split(',')[1],'base64'),width=def.meta?.width||png.readUInt32BE(16),height=def.meta?.height||(def.meta?width:png.readUInt32BE(20));
    w.DFMViewer.textures.set(id,{tex:new w.THREE.Texture({width,height}),name:def.name||id});
  }
  return w;
}
test('Crusher and Furnace terminals sample the inset screen of the current 64px texture',()=>{
  const w=runtime();
  for(const id of ['mechanical_crusher','alloy_smelter'])for(const state of ['idle','active']){
    const asset=w.DFM_DATA.catalog.find(a=>a.id===id),geometry=w.DFM_DATA.geometries[asset.models[state]];
    const terminal=geometry.meshes.find(m=>m.terminalTint);assert.ok(terminal);
    const u=terminal.uv.filter((_,i)=>i%2===0),v=terminal.uv.filter((_,i)=>i%2===1);
    assert.equal(Math.min(...u),3.25/16);assert.equal(Math.max(...u),12.75/16);
    assert.ok(Math.abs(Math.min(...v)-(1-7.25/16))<1e-6);
    assert.equal(Math.max(...v),1-3.25/16);
    const texture=w.DFM_DATA.textures[geometry.materials[terminal.tex]];
    assert.equal(texture.width,64);assert.ok(texture.meta);
  }
});
test('theme color changes only the three powered terminals, including both Miner cores',()=>{
  const w=runtime();
  for(const asset of w.DFM_DATA.catalog.filter(a=>a.terminalColor))for(const state of ['off','idle','active'])for(const core of asset.kind==='miner'?['basic','stabilized','none']:['basic']){
    const model=w.DFMViewer.build(asset,state,core),fixed=[],tinted=[];
    model.root.traverse(n=>{if(n.isMesh)(n.userData.terminalTint?tinted:fixed).push([n,n.material.color.getHexString()]);});
    const powered=state!=='off'&&(asset.kind!=='miner'||core!=='none');
    assert.equal(tinted.length>0,powered,`${asset.id} ${state} ${core}`);
    model.setTerminalColor('#f08a24');
    for(const [node,before]of fixed)assert.equal(node.material.color.getHexString(),before,'housing, core, warning and rotors retain their colors');
    for(const [node,before]of tinted)assert.notEqual(node.material.color.getHexString(),before);
    for(const value of ['#ffffff','#edf3ff','#fff0f5','#e8ffe8','#000000','#123456']){
      model.setTerminalColor(value);
      for(const [node]of tinted){assert.equal(node.material.color.getHexString(),value.slice(1),'preserve the selected sRGB color, including near-white pastels');assert.equal(node.material.toneMapped,false);}
    }
  }
});
test('terminal materials are isolated between previews and keep the shipped animation',()=>{
  const w=runtime();
  for(const asset of w.DFM_DATA.catalog.filter(a=>a.terminalColor)){
    const a=w.DFMViewer.build(asset,'active'),b=w.DFMViewer.build(asset,'idle'),before=[];
    b.root.traverse(n=>{if(n.isMesh)before.push([n.material,n.material.color.getHexString()]);});
    a.setTerminalColor('#9366de');before.forEach(([mat,color])=>assert.equal(mat.color.getHexString(),color));
    assert.ok(a.ownedMaterials.length>0);
    a.root.traverse(n=>{if(n.isMesh&&n.userData.terminalTint){assert.ok(n.material.isMeshBasicMaterial);assert.ok(n.material.map);}});
  }
  const active=w.DFM_DATA.textures['dimensionalfluxminer:block/dimensional_flux_miner/terminal_face_active_glow'];
  assert.ok(active.meta&&active.height>active.width);
});
