(() => {
  const section=document.querySelector('#particle-section');if(!section)return;
  const button=document.querySelector('#particle-toggle'),status=document.querySelector('#particle-status');
  let enabled=true;
  function apply(){button.setAttribute('aria-checked',String(enabled));status.textContent=window.DFM_I18N.t(enabled?'flux.particles.on':'flux.particles.off');window.DFM_APP.viewer?.setParticlesEnabled(enabled);}
  button.addEventListener('click',()=>{enabled=!enabled;apply();});
  window.DF_FLUX_EFFECTS={sync(asset){section.hidden=!window.DF_FLUX_PARTICLES.supports(asset.flux?.type);apply();}};
})();
