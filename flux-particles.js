/* Device particle previews use the game's sprites and the spawn regions and
 * directions from the mod's block animateTick methods. One bounded point batch
 * covers the portal particles and sparks; hidden effects never accumulate.
 */
(() => {
  const supported=new Set(['controller','battery','emitter','receiver','tesla']);
  function create(type,state,T,textures,definition){
    if(!supported.has(type)||!definition)return null;
    const eligible=type==='battery'?state==='charging'||state==='discharging':state==='active'||state==='idle'&&type==='controller';
    const max=64,positions=new Float32Array(max*3),colors=new Float32Array(max*3),sizes=new Float32Array(max),alphas=new Float32Array(max),frames=new Float32Array(max);
    const geometry=new T.BufferGeometry();
    for(const [name,array,width] of [['position',positions,3],['color',colors,3],['aSize',sizes,1],['aAlpha',alphas,1],['aFrame',frames,1]])geometry.setAttribute(name,new T.BufferAttribute(array,width).setUsage(T.DynamicDrawUsage));
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,vertexColors:true,toneMapped:false,
      uniforms:{atlas:{value:textures.get(definition.texture).tex},columns:{value:definition.columns},rows:{value:definition.rows},pointScale:{value:1000}},
      vertexShader:`attribute float aSize;attribute float aAlpha;attribute float aFrame;varying vec3 vTint;varying float vAlpha;varying float vFrame;uniform float pointScale;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*p;gl_PointSize=clamp(aSize*pointScale/max(.01,-p.z),0.0,40.0);vTint=color;vAlpha=aAlpha;vFrame=aFrame;}`,
      fragmentShader:`uniform sampler2D atlas;uniform float columns;uniform float rows;varying vec3 vTint;varying float vAlpha;varying float vFrame;
      void main(){vec2 uv=vec2((mod(vFrame,columns)+gl_PointCoord.x)/columns,(rows-1.0-floor(vFrame/columns)+1.0-gl_PointCoord.y)/rows);vec4 sprite=texture2D(atlas,uv);float alpha=sprite.a*vAlpha;if(alpha<.015)discard;gl_FragColor=vec4(sprite.rgb*vTint,alpha);
      #include <colorspace_fragment>
      }`});
    // Particle travel must not change the model's camera framing.
    geometry.boundingBox=new T.Box3().makeEmpty();
    const points=new T.Points(geometry,material);points.name='device_particles';points.frustumCulled=false;points.renderOrder=3;points.visible=eligible;
    const viewport=new T.Vector2();points.onBeforeRender=(renderer,scene,camera)=>{renderer.getDrawingBufferSize(viewport);material.uniforms.pointScale.value=viewport.y*camera.projectionMatrix.elements[5]/2;};
    const pool=Array.from({length:max},()=>({birth:-100,life:0}));let rng=193,cursor=0,next=0,clock=0,enabled=true,network='#52d9db';
    const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;},range=(a,b)=>a+random()*(b-a);
    const center=()=>[.5,type==='tesla'?25.5/16:type==='battery'?15/16:.5,type==='emitter'?.5-3.5/16:type==='receiver'?.5-1.75/16:.5];
    function spawn(t){
      const p=pool[cursor++%max],target=center();let start=[...target],end=[...target],incoming=false,straight=false,spark=false;
      const roll=random();
      if(type==='controller'){
        if(roll<.16){spark=true;start=[.5,3.25/16,.5];end=[.5,.6,.5];}
        else{incoming=true;straight=true;const face=Math.floor(random()*3),out=range(.8,1.2),spread=range(-.3,.3);start=[.5+(face===1?out:face===2?-out:spread),range(.25,.5),.5+(face===0?-out:spread)];end=target;}
      }else if(type==='receiver'){
        incoming=true;start=[target[0]+range(-.2,.2),target[1]+range(-.15,.25),target[2]-.5+range(-.2,.2)];end=target;
      }else if(type==='emitter'){
        spark=roll<.14;end=[start[0]+range(-.1,.1),start[1]+range(.8,1.3),start[2]-.4];
      }else if(type==='battery'){
        incoming=state==='charging';
        if(incoming){start=[target[0]+range(-.2,.2),target[1]+range(.3,.7),target[2]+range(-.2,.2)];end=target;}
        else{spark=roll<1/6;if(!spark)start=[target[0]+range(-.075,.075),target[1],target[2]+range(-.075,.075)];end=[start[0]+range(-.1,.1),start[1]+range(.8,1.3),start[2]+range(-.1,.1)];}
      }else{
        incoming=roll<.4;
        if(incoming){start=[target[0]+range(-.6,.6),target[1]+range(0,.6),target[2]+range(-.6,.6)];end=target;}
        else{const a=random()*Math.PI*2,r=range(.3,.45);start=[target[0]+Math.cos(a)*r,target[1]+.1,target[2]+Math.sin(a)*r];end=[start[0]+Math.cos(a)*.2,start[1]+range(.7,1.2),start[2]+Math.sin(a)*.2];spark=roll>.85;}
      }
      const colorRoll=random(),tint=new T.Color(spark?0xf2eddc:colorRoll<.42?0xcc55ff:colorRoll<.8?0x3b82f6:network),brightness=range(.5,1),electric=type==='tesla'&&roll>.96;
      tint.multiplyScalar(brightness);p.birth=t;p.life=electric?range(.25,.45):spark?range(1.5,2.05):range(1.1,1.7);p.start=start;p.end=end;p.incoming=incoming;p.straight=straight;p.spark=spark;p.electric=electric;p.color=colorRoll>=.8&&!spark?'network':'fixed';p.tint=tint;p.brightness=brightness;p.size=spark?range(.035,.055):range(.04,.07);p.frame=definition.portalFrames[Math.floor(random()*definition.portalFrames.length)];
    }
    function clear(){sizes.fill(0);alphas.fill(0);pool.forEach(p=>p.life=0);geometry.attributes.aSize.needsUpdate=geometry.attributes.aAlpha.needsUpdate=true;}
    return {points,geometry,material,eligible,
      setEnabled(value){enabled=!!value;points.visible=enabled&&eligible;clear();next=clock+.12;},
      setNetworkColor(value){network=value;for(let i=0;i<max;i++){const p=pool[i];if(p.color==='network'){p.tint.set(value).multiplyScalar(p.brightness);p.tint.toArray(colors,i*3);}}geometry.attributes.color.needsUpdate=true;},
      step(seconds){clock=seconds;if(!enabled||!eligible){clear();return;}
        const interval=type==='tesla'?.10:type==='battery'?(state==='charging'?.18:.12):.18;
        // Rendering may resume after a long pause; skip expired births instead of bursting.
        if(seconds-next>2)next=seconds-1;
        while(next<=seconds){spawn(next);next+=interval;}
        for(let i=0;i<max;i++){
          const p=pool[i],age=(seconds-p.birth)/p.life;if(!p.life||age<0||age>=1){sizes[i]=alphas[i]=0;continue;}
          const mix=p.incoming?1-Math.pow(1-age,1.3):age;
          for(let j=0;j<3;j++)positions[i*3+j]=p.start[j]+(p.end[j]-p.start[j])*mix;
          if(p.incoming&&!p.straight)positions[i*3+1]+=(type==='battery'?.04:.2)*Math.sin(Math.PI*age);
          alphas[i]=Math.min(1,age/.10,(1-age)/.30);sizes[i]=p.size*(p.incoming?1-age*.65:1-age*.25);
          p.tint.toArray(colors,i*3);frames[i]=p.electric?definition.electricFrame:p.spark?definition.sparkFrames[Math.min(definition.sparkFrames.length-1,Math.floor(age*definition.sparkFrames.length))]:p.frame;
        }
        for(const attribute of Object.values(geometry.attributes))attribute.needsUpdate=true;
      },
      get enabled(){return enabled;},get liveCount(){return pool.filter(p=>p.life>0&&clock-p.birth>=0&&clock-p.birth<p.life).length;}
    };
  }
  window.DF_FLUX_PARTICLES={create,supports:type=>supported.has(type)};
})();
