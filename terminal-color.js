(() => {
  'use strict';
  const section=document.querySelector('#terminal-color-section');if(!section)return;
  const t=(key,vars)=>window.DFM_I18N.t(key,vars),input=document.querySelector('#terminal-color'),hex=document.querySelector('#terminal-color-hex'),presets=document.querySelector('#terminal-color-presets');
  const initial='#45e5e9';let color=initial;
  function apply(value){
    if(!/^#[0-9a-f]{6}$/i.test(value))return false;
    color=value.toLowerCase();input.value=color;hex.value=color.toUpperCase();
    for(const button of presets.children)button.setAttribute('aria-pressed',String(button.dataset.color===color));
    window.DFM_APP.viewer?.setTerminalColor(color);return true;
  }
  for(const [value,label]of [[initial,'cyan'],['#c6a5ff','violet'],['#f08a24','orange'],['#73c887','green'],['#ffe075','yellow'],['#edf3ff','white']]){
    const button=document.createElement('button');button.type='button';button.className='network-color-preset';button.dataset.color=value;button.style.backgroundColor=value;button.title=t('flux.color.'+label);button.setAttribute('aria-label',t('flux.color.choose',{color:t('flux.color.'+label)}));button.setAttribute('aria-pressed',String(value===color));button.addEventListener('click',()=>apply(value));presets.append(button);
  }
  input.addEventListener('input',()=>apply(input.value));
  hex.addEventListener('input',()=>apply(hex.value.startsWith('#')?hex.value:'#'+hex.value));
  hex.addEventListener('blur',()=>{hex.value=color.toUpperCase();});
  document.querySelector('#terminal-color-reset').addEventListener('click',()=>apply(initial));
  window.DFM_TERMINAL_COLOR={sync(asset){section.hidden=!asset.terminalColor;apply(color);}};
})();
