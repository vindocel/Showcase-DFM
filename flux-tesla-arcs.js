/* TeslaArcs and the crown emission point from the mod's block renderer. */
(() => {
  'use strict';
  function create(T){
    const life=.4,growth=.25,segments=16;
    const group=new T.Group();
    group.name='tesla_arcs';
    const layers=[[.045,0x5fc8ff,90/255],[.012,0xe0f8ff,230/255]].map(([width,color,opacity])=>{
      const geometry=new T.BufferGeometry();
      const positions=new T.BufferAttribute(new Float32Array(segments*2*12*3),3).setUsage(T.DynamicDrawUsage);
      geometry.setAttribute('position',positions);
      geometry.boundingBox=new T.Box3().makeEmpty();
      const material=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
      const mesh=new T.Mesh(geometry,material);
      mesh.frustumCulled=false;
      mesh.renderOrder=4;
      group.add(mesh);
      return {width,opacity,geometry,positions,material};
    });
    const vertical=new T.Vector3(0,1,0),horizontal=new T.Vector3(1,0,0);
    const axis=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
    function perpendicular(a,b){
      axis.subVectors(b,a).normalize();
      u.crossVectors(axis,Math.abs(axis.y)<.9?vertical:horizontal).normalize();
      v.crossVectors(axis,u);
    }
    let seed=83,next=.35,born=0,arc=null,enabled=true;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    function path(a,b,jitter){
      let points=[a,b],offset=a.distanceTo(b)*jitter;
      for(let split=0;split<4;split++){
        const refined=[];
        for(let i=0;i<points.length-1;i++){
          const start=points[i],end=points[i+1];
          perpendicular(start,end);
          const angle=random()*Math.PI*2,amount=(random()*2-1)*offset;
          const midpoint=start.clone().lerp(end,.5);
          midpoint.addScaledVector(u,Math.cos(angle)*amount).addScaledVector(v,Math.sin(angle)*amount);
          refined.push(start,midpoint);
        }
        points=[...refined,points.at(-1)];
        offset*=.55;
      }
      return points;
    }
    function spawn(){
      const angle=random()*Math.PI*2,cos=Math.cos(angle),sin=Math.sin(angle);
      const start=new T.Vector3(.5+cos*6.5/16,25.5/16,.5+sin*6.5/16);
      const reach=.6+random()*.8,drift=(random()-.5)*.6;
      const end=start.clone().add(new T.Vector3(cos*reach-sin*drift,-.7+random()*1.1,sin*reach+cos*drift));
      const points=path(start,end,.22);
      const forkFrom=random()<.45?4+Math.floor(random()*8):0;
      let fork=null;
      if(forkFrom){
        const along=end.clone().sub(start).multiplyScalar(.35+random()*.25);
        const bend=new T.Vector3(random()-.5,random()-.5,random()-.5).multiplyScalar(along.length()*.9);
        const origin=points[forkFrom];
        fork=path(origin,origin.clone().add(along).add(bend),.22*.8);
      }
      return {points,fork,forkFrom};
    }
    function writePath(positions,points,shown,halfWidth,index){
      for(let i=0;i<shown;i++){
        const a=points[i],b=points[i+1];
        perpendicular(a,b);
        for(const half of [u,v]){
          const x=half.x*halfWidth,y=half.y*halfWidth,z=half.z*halfWidth;
          positions.setXYZ(index++,a.x-x,a.y-y,a.z-z);
          positions.setXYZ(index++,a.x+x,a.y+y,a.z+z);
          positions.setXYZ(index++,b.x+x,b.y+y,b.z+z);
          positions.setXYZ(index++,a.x-x,a.y-y,a.z-z);
          positions.setXYZ(index++,b.x+x,b.y+y,b.z+z);
          positions.setXYZ(index++,b.x-x,b.y-y,b.z-z);
        }
      }
      return index;
    }
    group.visible=false;
    return {group,materials:layers.map(layer=>layer.material),geometries:layers.map(layer=>layer.geometry),
      setEnabled(value){
        if(enabled===!!value)return;
        enabled=!!value;
        arc=null;
        group.visible=false;
      },
      step(seconds){
        if(!enabled)return;
        if(seconds>=next){
          born=seconds;
          next=seconds+life+.45+random()*1.3;
          arc=spawn();
        }
        const age=(seconds-born)/life;
        group.visible=!!arc&&age<1;
        if(!group.visible)return;
        const shown=Math.max(1,Math.round(Math.min(1,age/growth)*segments));
        const fade=Math.min(1,(1-age)/(1-growth));
        const strength=fade*(.75+.25*Math.sin(seconds*180+born*60));
        for(const {width,opacity,positions,geometry,material} of layers){
          let count=writePath(positions,arc.points,shown,width/2,0);
          if(arc.fork&&shown>arc.forkFrom)count=writePath(positions,arc.fork,shown,width*.4,count);
          geometry.setDrawRange(0,count);
          positions.needsUpdate=true;
          material.opacity=opacity*strength;
        }
      }
    };
  }
  window.DF_TESLA_ARCS={create};
})();
