import {useEffect, useRef} from 'react';
import * as T from 'three';
// Rider entrance temporarily disabled; keep ValleyKnight.ts for a later return.
// import {createKnight} from './ValleyKnight';

const {sin,cos,PI,exp}=Math;
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const originalRoad=(z:number)=>8-(z-3)*.43+2.35*sin((z-3)*.54);
const approachStart=4.6,approachEnd=10.4;
// The gate is centered on x=8. Keep its threshold straight, then join the
// existing winding road with matching position and tangent at the far end.
export function valleyRoad(z:number){
 if(z<=approachStart)return 8;
 if(z>=approachEnd)return originalRoad(z);
 const span=approachEnd-approachStart,t=(z-approachStart)/span;
 const end=originalRoad(approachEnd),tangent=span*(-.43+2.35*.54*cos((approachEnd-3)*.54));
 return (2*t**3-3*t*t+1)*8+(-2*t**3+3*t*t)*end+(t**3-t*t)*tangent;
}
const roadHalfWidth=(z:number)=>.82+.05*(z-3);
function intersectsApproach(x:number,z:number,radius:number){
 const min=Math.max(3,z-radius),max=Math.min(approachEnd,z+radius);
 if(min>max)return false;
 // Sample the nearside edges as well as the center to allow for the curve.
 for(let i=0;i<=4;i++){
  const zz=min+(max-min)*i/4;
  if(Math.abs(x-valleyRoad(zz))<roadHalfWidth(zz)+radius+.12)return true;
 }
 return false;
}
const hill=(x:number,z:number)=>.5*sin(x*.32+z*.18)+.32*sin(z*.58-x*.2)+
  4.65*exp(-((x-8)**2/56+z*z/54))+2*exp(-((x+5)**2/46+(z-2)**2/32))+
  1.65*exp(-((x-15)**2/27+(z-14)**2/38));

function createValley(canvas:HTMLCanvasElement,onReady:()=>void) {
 const low=(navigator.hardwareConcurrency<=4 || devicePixelRatio>2);
 const renderer=new T.WebGLRenderer({canvas,antialias:!low,powerPreference:'low-power'});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.2,190);
 scene.fog=new T.Fog(0xdbedea,24,113);
 const sky=new T.Mesh(new T.SphereGeometry(160,32,16),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 dir;
  void main(){
   float h=normalize(dir).y*1.35;
   gl_FragColor=vec4(mix(vec3(1.,.876,.63),vec3(.106,.518,.855),smoothstep(-.1,.22,h)),1.);
   #include <colorspace_fragment>
  }`
 }));
 scene.add(sky);
 const sun=new T.DirectionalLight(0xffebc7,2.38);
 sun.position.set(-20,34,19);
 sun.target.position.set(6,0,6);
 scene.add(sun,sun.target,new T.HemisphereLight(0xe4f6ff,0xffdbcd,1.75));
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;
 renderer.shadowMap.needsUpdate=true;
 sun.castShadow=true;
 sun.shadow.mapSize.setScalar(low?1024:2048);
 Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:90});
 sun.shadow.bias=-.0002;
 sun.shadow.normalBias=.024;
 let seed=812;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const pick=(list:string[])=>list[Math.floor(rand()*list.length)];
 const shape=new T.Shape();
 shape.moveTo(-.5,-.5);shape.lineTo(.5,-.5);shape.lineTo(0,.5);shape.closePath();
 const shapes={
  box:new T.BoxGeometry(),roof:new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false}).translate(0,0,-.5),
  ball:new T.IcosahedronGeometry(.5,0),leaf:new T.IcosahedronGeometry(.5,1),
  pine:new T.ConeGeometry(.5,1,7),cone:new T.ConeGeometry(.5,1,14),
  arch:new T.CylinderGeometry(.5,.5,1,20).rotateX(PI/2),
  drum:new T.CylinderGeometry(.5,.5,1,14),flare:new T.CylinderGeometry(.5,.41,1,14),
  cloud:new T.IcosahedronGeometry(.5,2)
 };
 type Kind=keyof typeof shapes;
 const batches=new Map<Kind,{matrix:T.Matrix4;color:T.Color}[]>();
 const dummy=new T.Object3D();
 function place(k:Kind,color:string,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,tilt=0){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,yaw,tilt,'YXZ');dummy.updateMatrix();
  if(!batches.has(k)) batches.set(k,[]);
  batches.get(k)!.push({matrix:dummy.matrix.clone(),color:new T.Color(color)});
 }
 const box=place.bind(null,'box');
 const turf=['#98bb50','#91b94b','#a1bd50','#a9c457','#90b256'];
 const stone='#ffebc5', trim='#cea776',oak='#73422e',shadow='#413139',red='#c33920',gold='#ffbb31';
 // A single, low-poly mesh per landscape band. The road follows the same height field.
 function strip(rows:number,cols:number,point:(u:number,v:number)=>number[],colors:string[]){
  const pos:number[]=[],tints:number[]=[];
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
   const a=point(j,i),b=point(j+1,i),c=point(j,i+1),d=point(j+1,i+1);
   const color=new T.Color(pick(colors));
   for(const p of [a,c,b,c,d,b]){pos.push(...p);tints.push(...color.toArray())}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  mesh.receiveShadow=true;scene.add(mesh);
 }
 strip(68,86,(j,i)=>{const x=j*.8-34,z=i*.8-30;return [x,hill(x,z),z]},turf);
 const road=valleyRoad;
 strip(112,4,(j,i)=>{const z=3+i*.2,x=road(z)+(j-2)*(.41+.005*i);return [x,hill(x,z)+.078,z]},['#f5cb83','#ebc383','#efc986']);
 for(let i=0;i<3;i++){
  const peaks=Array.from({length:34},()=>rand()*6);
  strip(3,33,(j,k)=>[j*4-64+k*1.3,-4+[1,1,.58,0][k]*(6+peaks[j]+i*3+2*sin(j*1.73)), -22-i*12+k*4],
   [['#639758','#709d5f'],['#4d8787','#477988'],['#417f9d','#4b7196']][i]);
 }
 const flags:T.Mesh[]=[];
 function tower(x:number,z:number,top:number,r:number,roof=true){
  const ring=(kind:'drum'|'flare'|'cone',c:string,y:number,d:number,h:number)=>place(kind,c,x,y,z,d*r,h,d*r);
  ring('drum',stone,top/2,2,top);
  ring('flare',trim,top-.76,2.4,.48);
  ring('drum',stone,top-.37,2.4,.6);
  ring('drum',trim,top-.1,2.48,.13);
  ring('drum',trim,top-2.6*r,2.06,.12);
  for(let i=0;i<14;i++){
   const a=i*PI/7;
   if(!roof||i%2===0) box(stone,x+1.04*r*sin(a),top+.14,z+1.04*r*cos(a),.28*r,.38,.32*r,a);
   if(i%2===0)for(const y of [top-1.6*r,top-3.5*r]){
    box(shadow,x+.98*r*sin(a),y,z+.98*r*cos(a),.21*r,.75*r,.08,a);
    box(trim,x+r*sin(a),y-.4*r,z+r*cos(a),.33*r,.1,.14,a);
   }
  }
  if(!roof)return;
  ring('drum',oak,top+.05,2.74,.19);
  for(let i=0;i<4;i++)ring('cone',[red,'#ce3f20','#d44620','#df5529'][i],top+(1.45+.20*i)*r,2.88-.46*i,(2.8-.22*i)*r);
  const tip=top+3.1*r;
  if(top<8)return;
  ring('drum',oak,tip+.6,.058,1.35);
  ring('drum',gold,tip+1.29,.17,.14);
  const pennant=new T.PlaneGeometry(1.58,.65,10,2).translate(.79,0,0);
  const flag=new T.Mesh(pennant,new T.MeshBasicMaterial({color:'#e62a1b',side:T.DoubleSide}));
  flag.position.set(x,tip+.85,z);flags.push(flag);scene.add(flag);
 }
 function wall(x:number,z:number,w:number,h:number){
  box(stone,x,h/2,z,w,h,.84);
  box(trim,x,h-.43,z,w,.16,1.04);
  for(let i=0;i<w;i+=.68)box(stone,x+i-w/2+.18,h+.21,z,.39,.45,.78);
 }
 wall(8,.42,9,8.4);
 box(stone,8,5.5,-1.7,4.7,11,3.8);
 box(trim,8,10.64,.25,4.8,.22,.21);
 for(const x of [7.6,8.17,8.74]){
  box(shadow,x,9.78,.23,.33,1.08,.12);
  place('arch',shadow,x,10.32,.23,.33,.33,.12);
  box(trim,x,9.2,.26,.45,.17,.19);
 }
 place('roof',red,8,12,-1.7,5.45,2.3,4.5,PI/2);
 tower(8.65,-2.1,13.3,1.28);
 tower(6.23,-.76,11.75,1.01);
 tower(10.27,-.28,10.5,.9);
 tower(3.76,.3,8.94,.97);
 tower(12.15,.42,8.12,1.03,false);
 wall(8,3,7.36,6.85);
 tower(4.44,3,7.15,.88,false);tower(11.5,3,7.62,.92);
 box(trim,8,4,3.5,2.67,6.5,.36);
 box(shadow,8,3.12,3.72,1.92,4.28,.14);
 place('arch',shadow,8,5.24,3.72,1.92,1.92,.14);
 for(let i=-3;i<=3;i++)box(oak,8+i*.23,5.5-i*i*.015,3.81,.076,1.12-i*i*.058,.06);
 box(oak,8,5.29,3.81,1.91,.094,.1);
 for(let i=0;i<=10;i++){
  const a=i*PI/10;
  box(stone,8+1.12*cos(a),5.24+1.12*sin(a),3.72,.3,.3,.19,0,a);
 }
 // Banner and its emblem are separated from the arch stones and each other in depth.
 box(red,8,6.85,3.94,.74,1.16,.10);
 box(gold,8,6.8,4.016,.32,.32,.04,0,PI/4);
 for(const x of [5.99,10.01])tower(x,3.55,7.81,.68);
 for(let i=0;i<145;i++){
  const a=rand()*PI*2,r=4.8+rand()*2.2,x=8+sin(a)*r,z=cos(a)*r;
  if(z>0&&Math.abs(x-originalRoad(z))<1.38)continue;
  // Consume the same seeded samples even when clearing the revised road.
  const color=pick(['#b2a782','#8a8869','#bbb188']),w=1+rand(),h=1+rand()*2.5;
  if(!intersectsApproach(x,z,Math.max(w,1.4)/2))place('ball',color,x,hill(x,z),z,w,h,1.4,a);
 }
 const chimneys:T.Vector3[]=[];
 function house(x:number,z:number,s:number,yaw:number){
  const y=hill(x,z);
  function part(k:Kind,c:string,u:number,v:number,w:number,dx:number,dy:number,dz:number,tilt=0){
   place(k,c,x+(u*cos(yaw)+w*sin(yaw))*s,y+v*s,z+(w*cos(yaw)-u*sin(yaw))*s,dx*s,dy*s,dz*s,yaw,tilt);
  }
  const color=pick([red,'#da5928','#e77e36','#396a78']);
  part('box',stone,0,.42,0,2.26,2.16,2.52);
  part('roof',stone,0,2.12,0,2.26,1.3,2.52);
  for(const sign of [-1,1]){
   part('box',color,.69*sign,2,0,2.1,.17,3.06,-.81*sign);
   part('box',oak,1.12*sign,.56,1.26,.12,1.96,.14);
   part('box',oak,1.12*sign,1.42,0,.12,.16,2.59);
   part('box',oak,1.12*sign,.53,0,.12,.12,2.59);
   part('box',oak,.42*sign,1.87,1.28,.1,.76,.14,.67*sign);
   part('box',oak,.62*sign,.97,1.27,.39,.51,.06);
   part('box',trim,.62*sign,.97,1.32,.06,.51,.04);
   part('box',trim,.62*sign,.97,1.32,.39,.06,.04);
   part('box',oak,.62*sign,.68,1.34,.5,.08,.19);
   part('box',oak,1.14*sign,.94,0,.08,.54,.48);
  }
  part('box',oak,0,1.47,1.28,2.35,.14,.12);
  part('box',oak,0,2.12,1.28,.13,1.24,.1);
  part('box',oak,0,.45,1.28,.51,1.21,.08);
  part('box',trim,.76,2.37,-.5,.39,1.36,.41);
  part('box',oak,.76,3.04,-.5,.48,.16,.51);
  chimneys.push(new T.Vector3(x+(.76*cos(yaw)-.5*sin(yaw))*s,y+3.14*s,z+(-.5*cos(yaw)-.76*sin(yaw))*s));
 }
 const village=[[3,7,1,.46],[3.9,8.9,.68,-.4],[1.3,9.3,.83,.5],[12.68,7.48,1.12,-.4],[10.32,10,.89,-.64],[14.5,11,1,.16],[7.9,11.5,.87,-.22],[8.95,14.4,1.18,-.78],[-.65,13.9,.87,.34],[-3,11.1,1,.17]];
 // The small cottage at (3.9,8.9) overlaps the road. Keep its clearing and PRNG sequence.
 for(const [x,z,s,a] of village){if(x===3.9&&z===8.9){rand();continue}house(x,z,s,a)}
 for(let i=0;i<1300;i++){
  const x=rand()*64-28,z=rand()*41-19,y=hill(x,z);
  if((z>=3&&Math.abs(x-originalRoad(z))<2.86+.042*(z-3))||
     (z>=5&&x>-4&&x<11&&rand()<.77)||
     (Math.hypot(x-8,z)<6)||village.some(([a,b])=>Math.hypot(x-a,z-b)<1.86))continue;
  const s=.55+rand()*(z>3?.81:1.04),clear=!intersectsApproach(x,z,.8*s);
  if(clear)box(oak,x,y+.55*s,z,.17*s,1.46*s,.17*s);
  if(rand()<.52){
   if(clear)for(let j=0;j<2;j++)place('pine',j?'#338459':'#1f684d',x,y+(1.08+j*.76)*s,z,(1.3-j*.26)*s,1.57*s,(1.3-j*.26)*s);
  }else{
   const color=pick(['#66a037','#82b33c','#4f9440','#c3be36']);
   if(clear)place('leaf',color,x,y+1.24*s,z,1.34*s,1.6*s,1.41*s);
  }
 }
 for(let i=0;i<550;i++){
  const z=8+rand()*14,x=road(z)+(rand()<.5?-1:1)*(1.26+(z-8)*.04+rand()*3);
  place('ball',pick(['#ffe36f','#fffad6','#f88b35','#6fa33c']),x,hill(x,z)+.105,z,.1,.15,.1);
 }
 for(let i=0;i<10;i++){
  const x=rand()*108-54,y=10+rand()*8,z=-36+rand()*20;
  for(let j=0;j<8;j++)place('cloud','#fffcf0',x+rand()*11,y+rand(),z+rand(),4+rand()*5,1+rand()*4,5);
 }
 const elapsed={value:0};
 for(const [kind,batch] of batches){
  const mat=new T.MeshLambertMaterial({flatShading:kind==='cone'});
  if(kind==='leaf'||kind==='pine')mat.onBeforeCompile=shader=>{
   shader.uniforms.time=elapsed;
   shader.vertexShader='uniform float time;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ntransformed.x += .032 * (position.y+.5) * sin(1.7*time+instanceMatrix[3].x);');
  };
  const mesh=new T.InstancedMesh(shapes[kind],mat,batch.length);
  batch.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
  mesh.castShadow=mesh.receiveShadow=kind!=='cloud';
  mesh.name=kind;scene.add(mesh);
 }
 const clouds=scene.getObjectByName('cloud')!;
 const smoke=new T.InstancedMesh(shapes.cloud,new T.MeshBasicMaterial({color:'#fffbed',transparent:true,opacity:.35,depthWrite:false}),chimneys.length*5);
 smoke.frustumCulled=false;scene.add(smoke);
 const birds=Array.from({length:6},()=>{
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(18),3));
  const bird=new T.Mesh(geometry,new T.MeshBasicMaterial({color:'#39464c',side:T.DoubleSide}));
  scene.add(bird);return bird;
 });
 // const animateKnight=createKnight(scene,hill,road);
 function animate(t:number,reduced=false){
  // animateKnight(t,reduced);
  elapsed.value=t;
  clouds.position.x=sin(t*.024)*9;
  for(const flag of flags){
   const p=flag.geometry.attributes.position;
   for(let i=0;i<p.count;i++){
    const u=i%11/10;
    p.setXYZ(i,1.58*u,(1-Math.floor(i/11))*.32*(1-u*.95)+.09*u*sin(5*t-6*u),.22*u*sin(6*t-8*u));
   }
   p.needsUpdate=true;
  }
  chimneys.forEach((v,j)=>{
   for(let i=0;i<5;i++){
    const u=(t*.24+j*.36+i*.2)%1;
    dummy.position.copy(v);dummy.position.y+=u*2;dummy.position.x+=u*u*1.55+.14*sin(u*8+j);
    dummy.rotation.set(0,0,0);dummy.scale.setScalar(.54*sin(PI*u));dummy.updateMatrix();smoke.setMatrixAt(j*5+i,dummy.matrix);
   }
  });smoke.instanceMatrix.needsUpdate=true;
  birds.forEach((bird,i)=>{
   bird.position.set(-5+17*sin(t*.126+i*.09),13+i*.5+sin(t*.58+i),-9+5*cos(t*.126+i*.09));
   const h=.29*sin(t*5+i);
   bird.geometry.attributes.position.array.set([0,0,0,.48,h,0,.15,.07,.17,0,0,0,-.48,h,0,-.15,.07,.17]);
   bird.geometry.attributes.position.needsUpdate=true;
  });
 }
 let raf=0,last=0,time=0,scroll=0,dirty=true;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const resize=()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  camera.aspect=w/h;
  camera.fov=Math.max(35,Math.min(64,45/camera.aspect));
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio,low?1:1.6,Math.sqrt(2300000/(w*h))));
  renderer.setSize(w,h,false);dirty=true;
 };
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
 function draw(now:number){
  raf=requestAnimationFrame(draw);
  if(document.hidden||(!dirty&&(motion.matches||now-last<(low?40:32))))return;
  time+=Math.min(.08,(now-last)/1000);last=now;
  scroll+=(clamp(window.scrollY/window.innerHeight)-scroll)*.11;
  const t=motion.matches?0:time,s=motion.matches?0:scroll;
  camera.position.set(sin(t*.13)*1.48+6*s,13.65+sin(t*.17)*.32-4*s,41-7*s);
  camera.lookAt(0,7.3-4*s,0);sky.position.copy(camera.position);
  animate(t,motion.matches);renderer.render(scene,camera);dirty=false;
 }
 draw(0);onReady();
 return ()=>{
  cancelAnimationFrame(raf);observer.disconnect();
  scene.traverse(m=>{if(m instanceof T.Mesh){m.geometry.dispose();m.material.dispose();if(m instanceof T.InstancedMesh)m.dispose()}});
  sun.shadow.dispose();renderer.dispose();
 };
}

export default function Valley({onReady,onFallback}:{onReady:()=>void;onFallback:()=>void}){
 const ref=useRef<HTMLCanvasElement>(null),ready=useRef(onReady);
 ready.current=onReady;
 useEffect(()=>{
  const canvas=ref.current!;
  let dispose:(()=>void)|undefined;
  try{
   if(!canvas.getContext('webgl2',{antialias:navigator.hardwareConcurrency>4&&devicePixelRatio<=2,powerPreference:'low-power'}))return;
   canvas.addEventListener('webglcontextlost',onFallback);
   dispose=createValley(canvas,()=>ready.current());
  }catch{onFallback()}
  return ()=>{
   canvas.removeEventListener('webglcontextlost',onFallback);
   dispose?.();
  };
 },[onFallback]);
 return <canvas aria-hidden="true" ref={ref} style={{position:'absolute',inset:0,width:'100%',height:'100%'}}/>;
}
