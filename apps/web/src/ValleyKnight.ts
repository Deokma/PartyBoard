import * as T from 'three';

/** A small, articulated low-poly rider, using the same palette as the valley. */
export function createKnight(scene:T.Scene,hill:(x:number,z:number)=>number,road:(z:number)=>number) {
 const root=new T.Group(),body=new T.Group();
 root.name='valley-mounted-knight';
 root.add(body);root.scale.setScalar(.91);scene.add(root);
 const make=(color:string)=>new T.MeshLambertMaterial({color,flatShading:true});
 const horse=make('#72482d'),mane=make('#372a25'),hoof=make('#3d312d'),leather=make('#4a3027'),
   blanket=make('#b6452b'),metal=make('#c5d6d5'),darkMetal=make('#486668'),gold=make('#f3bc47');
 const ball=new T.IcosahedronGeometry(.5,1),box=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,7),
   cone=new T.ConeGeometry(.5,1,9);
 function part(parent:T.Object3D,geometry:T.BufferGeometry,material:T.Material,
  x:number,y:number,z:number,w:number,h:number,d:number,rx=0,rz=0){
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.set(rx,0,rz);
  parent.add(mesh);return mesh;
 }
 // Horse, with the head pointing along +Z and a freely moving tail.
 part(body,ball,horse,0,1.04,-.04,.75,.73,1.48);
 part(body,ball,horse,0,1.05,-.56,.69,.65,.59);
 const neck=new T.Group();neck.position.set(0,1.24,.47);body.add(neck);
 part(neck,ball,horse,0,.24,.21,.43,.98,.46,.49);
 part(neck,ball,horse,0,.63,.36,.39,.45,.67,.29);
 part(neck,ball,mane,0,.72,.14,.24,.3,.44);
 part(neck,box,mane,0,.28,-.04,.13,.61,.16,.48);
 for(const side of [-1,1]){
  part(neck,cone,horse,side*.12,.91,.26,.12,.28,.14,-.14,side*.15);
  part(neck,ball,hoof,side*.18,.68,.49,.055,.06,.055);
 }
 part(neck,box,leather,0,.59,.56,.41,.075,.09,.29);
 const tail=new T.Group();tail.position.set(0,1.22,-.76);body.add(tail);
 part(tail,ball,mane,0,-.34,-.13,.19,.74,.22,-.36);
 // Four two-segment legs; separate pivots let the hoof fold on the recovery stroke.
 const legs:{upper:T.Group;lower:T.Group;phase:number}[]=[];
 for(const z of [-.47,.50])for(const x of [-.24,.24]){
  const upper=new T.Group();upper.position.set(x,.94,z);body.add(upper);
  part(upper,ball,horse,0,-.17,0,.24,.53,.26);
  const lower=new T.Group();lower.position.y=-.40;upper.add(lower);
  part(lower,cylinder,horse,0,-.19,0,.135,.40,.135);
  part(lower,box,hoof,0,-.40,.035,.16,.135,.24);
  legs.push({upper,lower,phase:(z>0?0:Math.PI)+(x>0?.65:0)});
 }
 // Red saddlecloth, plated rider, helmet, plume and gold-trimmed shield.
 part(body,box,blanket,0,1.37,-.09,.77,.1,.79);
 for(const side of [-1,1])part(body,box,blanket,side*.37,1.14,-.09,.07,.45,.69,0,side*.12);
 part(body,ball,leather,0,1.44,-.13,.5,.16,.57);
 const rider=new T.Group();rider.position.set(0,1.48,-.10);body.add(rider);
 part(rider,ball,metal,0,.31,0,.48,.56,.31);
 part(rider,box,darkMetal,0,.08,0,.43,.12,.30);
 part(rider,ball,metal,0,.71,.025,.34,.39,.34);
 part(rider,box,darkMetal,0,.72,.166,.28,.065,.045);
 part(rider,cone,blanket,0,.98,-.055,.15,.25,.24,-.42);
 for(const side of [-1,1]){
  part(rider,ball,metal,side*.25,.45,.04,.22,.23,.22);
  part(rider,cylinder,metal,side*.28,.27,.15,.115,.39,.115,-.74,side*.12);
  part(rider,ball,leather,side*.25,.15,.29,.12,.13,.13);
  part(rider,cylinder,darkMetal,side*.29,-.16,.09,.15,.49,.15,.16,side*.19);
  part(rider,box,metal,side*.31,-.42,.12,.18,.17,.27);
 }
 const shield=new T.Group();shield.position.set(-.37,.27,.055);shield.rotation.y=-Math.PI*.42;rider.add(shield);
 part(shield,ball,gold,0,0,0,.30,.48,.11);
 part(shield,ball,blanket,0,0,.054,.25,.41,.07);
 part(shield,box,gold,0,0,.095,.075,.075,.03,0,Math.PI/4);
 // Cheap grounded contact shadow; doesn't invalidate the cached valley shadow map.
 const cast=new T.Mesh(new T.CircleGeometry(.50,20).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({color:'#3b382e',transparent:true,opacity:.22,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
 cast.scale.set(1,1,1.6);scene.add(cast);
 const routeX=(z:number)=>{
  const u=Math.min(1,Math.max(0,(z-3.5)/1.8));
  return 8+(road(z)-8)*u*u*(3-2*u);
 };
 const pathStart=3.45,pathEnd=28.6,speed=2.85,run=(pathEnd-pathStart)/speed;
 const period=run+3.1;
 return (t:number,reduced=false)=>{
  const phase=t%period;
  const active=reduced||phase<=run;
  root.visible=cast.visible=active;
  if(!active)return;
  const z=reduced?7.2:pathStart+speed*phase;
  const x=routeX(z),ground=hill(x,z),dx=routeX(z+.04)-routeX(z-.04);
  root.position.set(x,ground+.10,z);root.rotation.y=Math.atan2(dx,.08);
  const stride=reduced?0:t*13.7;
  const bob=reduced?0:.055*(1-Math.cos(stride*2));
  body.position.y=bob;body.rotation.x=reduced?0:.045*Math.sin(stride);
  neck.rotation.x=reduced?0:.07*Math.sin(stride+.5);
  tail.rotation.x=reduced?0:.22*Math.sin(stride-.7);
  tail.rotation.z=reduced?0:.12*Math.sin(stride*.5);
  rider.rotation.x=reduced?0:.09*Math.sin(stride+.35);
  for(const leg of legs){
   const angle=stride+leg.phase;
   leg.upper.rotation.x=reduced?0:.68*Math.sin(angle);
   leg.lower.rotation.x=reduced?0:Math.max(0,.92*Math.sin(angle+.85));
  }
  cast.position.set(x,ground+.095,z);cast.rotation.y=root.rotation.y;
 };
}
