/* Receiver servo poses ported from TileDimensionalReceiver in the source mod.
 * Same ranges, seven pose fragments, weighted choices, glances and staggered
 * easeOutBack curves; a fixed seed keeps the demonstration reproducible.
 */
(() => {
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{const k=clamp(x)-1;return 1+2.9*k*k*k+1.9*k*k;};
  function receiver(seed=31){
    let rng=seed>>>0,last=2,from=[0,0,0],to=[0,0,0],back=null,start=0,duration=1,next=10,now=0;
    const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
    const int=n=>Math.floor(random()*n),range=(a,b)=>a+random()*(b-a),sign=()=>random()<.5?-1:1;
    next=10+int(40);
    function pose(tick){const t=clamp((tick-start)/duration),weights=[ease(t),ease((t-.25)/.75),ease((t-.45)/.55)];return from.map((v,i)=>v+(to[i]-v)*weights[i]);}
    function move(tick){
      from=pose(tick);
      if(back){to=back;back=null;}
      else{
        const weights=[5,3,2,3,2,2,2];let roll=int(weights.reduce((n,w,i)=>n+(i===last?0:w),0)),kind=2;
        for(let i=0;i<7;i++){if(i===last)continue;roll-=weights[i];if(roll<0){kind=i;break;}}
        switch(kind){
          case 0:to=[sign()*range(18,34),range(-6,6),range(-3,3)];break;
          case 1:to=[sign()*range(18,34),range(-5,5),sign()*range(8,16)];break;
          case 2:to=[range(-1.5,1.5),range(-1.5,1.5),0];break;
          case 3:to=[sign()*range(5,11),range(-3,3),range(-2,2)];break;
          case 4:to=[range(-8,8),range(12,22),range(-4,4)];break;
          case 5:to=[range(-8,8),-range(10,18),range(-4,4)];break;
          default:to=[range(-4,4),range(-4,4),sign()*range(10,18)];
        }
        // Native, wall-mounted orientation: keep looking upward except in the down pose.
        to[1]=kind===4?range(20,28):kind===5?-range(2,6):range(6,16);
        last=kind;if(int(5)===0)back=[...from];
      }
      start=tick;duration=7+int(6);next=tick+duration+(back?15+int(30):40+int(140));
    }
    return {sample(seconds){const tick=Math.max(now,seconds*20);while(next<=tick)move(next);now=tick;return pose(tick);}};
  }
  window.DF_FLUX_MOTION={receiver};
})();
