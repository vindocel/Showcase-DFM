(() => {
  const section=document.querySelector('#particle-section');if(!section)return;
  const button=document.querySelector('#particle-toggle'),status=document.querySelector('#particle-status');
  let enabled=true;
  function apply(){button.setAttribute('aria-checked',String(enabled));status.textContent=window.DFM_I18N.t(enabled?'flux.particles.on':'flux.particles.off');window.DFM_APP.viewer?.setParticlesEnabled(enabled);}
  button.addEventListener('click',()=>{enabled=!enabled;apply();});
  window.DF_FLUX_EFFECTS={sync(asset){
    const type=asset.flux?.type,tesla=type==='tesla',t=window.DFM_I18N.t;
    section.hidden=!window.DF_FLUX_PARTICLES.supports(type);
    document.querySelector('#particle-label').textContent=t(tesla?'flux.particles.tesla_label':'flux.particles.label');
    section.querySelector('.network-color-help').textContent=t(tesla?'flux.particles.tesla_help':'flux.particles.help');
    apply();
  }};
})();
