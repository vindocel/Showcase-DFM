/* The color belongs to the preview network, and is shared by its devices. */
(() => {
  const section=document.querySelector('#network-color-section');
  if(!section)return;
  const t=(key,vars)=>window.DFM_I18N.t(key,vars),input=document.querySelector('#network-color'),hex=document.querySelector('#network-color-hex'),presets=document.querySelector('#network-color-presets');
  let color='#52d9db';
  function apply(value){
    if(!/^#[0-9a-f]{6}$/i.test(value))return false;
    color=value.toLowerCase();input.value=color;hex.value=color.toUpperCase();
    for(const button of presets.children)button.setAttribute('aria-pressed',String(button.dataset.color===color));
    window.DFM_APP.viewer?.setNetworkColor(color);return true;
  }
  for(const [value,label] of [['#52d9db','cyan'],['#9366de','violet'],['#f08a24','orange'],['#73c887','green'],['#ffe075','yellow'],['#edf3ff','white']]){
    const button=document.createElement('button');button.type='button';button.className='network-color-preset';button.dataset.color=value;button.style.backgroundColor=value;button.title=t('flux.color.'+label);button.setAttribute('aria-label',t('flux.color.choose',{color:t('flux.color.'+label)}));button.setAttribute('aria-pressed',String(value===color));button.addEventListener('click',()=>apply(value));presets.append(button);
  }
  input.addEventListener('input',()=>apply(input.value));
  hex.addEventListener('input',()=>{const value=hex.value.startsWith('#')?hex.value:'#'+hex.value;apply(value);});
  hex.addEventListener('blur',()=>{hex.value=color.toUpperCase();});
  document.querySelector('#network-color-reset').addEventListener('click',()=>apply('#52d9db'));
  window.DF_FLUX_COLOR={sync(asset,state){
    section.hidden=!asset.flux;
    const wrench=state==='wrench';
    section.classList.toggle('color-controls-inactive',wrench);
    section.inert=wrench;
    apply(color);
  }};
})();
