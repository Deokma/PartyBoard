import { Arrivals, WorldLabels } from './ThreeEffects';
import * as THREE from 'three';
import { TILE_DEFS, featureComponents, type PlacedTile, type PublicGame } from '../../../../packages/games/tile-kingdom/src/index';
import type { BoardProps } from './Board';
import { featureAnchor, rotatePoint } from './art';
import { cornerSegments } from './roads';
import {scoreNodes,scoreContextTiles} from './scoreGeometry';
import { miniatureFor, surfaceFor, type MaterialImages, type PieceKind } from './miniatures';

const PI=Math.PI, ELEV=48*PI/180, DEFAULT_YAW=36*PI/180;
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const key=({x,y}:{x:number,y:number})=>x+','+y;
const colors:Record<string,string>={red:'#c9514f',blue:'#448ac7',green:'#509659',yellow:'#e9be50',purple:'#8f6ece',orange:'#dc8842',teal:'#44a3a2',pink:'#ce7796'};
function playerColor(id:string,values?:Record<string,string>){const c=values?.[id]??'#d8b15c';return colors[c.toLowerCase()]??c;}
interface CameraPose {x:number;z:number;yaw:number;span:number}
interface Figure {mesh:THREE.InstancedMesh;count:number}
interface Pulse {mesh:THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>;age:number;duration:number;size:number}
function texture(image:HTMLImageElement|null):THREE.Texture|null{
  if(!image)return null;const t=new THREE.Texture(image);t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t;
}
// Warm laminated wood on the four vertical edges of each tile.
function woodGrain(){
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=48;
  const ctx=canvas.getContext('2d')!;
  const gradient=ctx.createLinearGradient(0,0,0,48);
  for(const [t,color] of [[0,'#deb980'],[.11,'#aa7246'],[.16,'#805437'],[.18,'#be8854'],[.84,'#976041'],[.9,'#694633'],[1,'#563829']] as const){
    gradient.addColorStop(t,color);
  }
  ctx.fillStyle=gradient;ctx.fillRect(0,0,256,48);
  for(let i=0;i<60;i++){
    ctx.strokeStyle=i%2?'#fff1c021':'#472c2128';
    ctx.beginPath();
    for(let x=0;x<=256;x+=4)ctx.lineTo(x,i*.8+Math.sin(i+x*.06)*.45+Math.sin(i*.27+x*.03));
    ctx.stroke();
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  return map;
}
function gableRoof(){
  const s=new THREE.Shape();s.moveTo(-.5,-.5);s.lineTo(.5,-.5);s.lineTo(0,.5);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});g.translate(0,0,-.5);return g;
}
function meepleGeometry(){
  const s=new THREE.Shape(),p=[[-.17,.82],[.17,.82],[.29,.68],[.25,.53],[.44,.45],[.55,.29],[.43,.17],[.24,.27],[.25,.06],[.35,-.18],[.06,-.18],[0,.02],[-.06,-.18],[-.35,-.18],[-.25,.06],[-.24,.27],[-.43,.17],[-.55,.29],[-.44,.45],[-.25,.53],[-.29,.68]];
  s.moveTo(p[0][0],p[0][1]);p.slice(1).forEach(([x,y])=>s.lineTo(x,y));s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:.23,bevelEnabled:true,bevelThickness:.045,bevelSize:.038,bevelSegments:1,steps:1});g.translate(0,.18,-.115);return g;
}
const defaultProps:BoardProps={game:null};

export class ThreeScene {
  readonly renderer:THREE.WebGLRenderer;
  readonly scene=new THREE.Scene();
  readonly camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,220);
  readonly terrain=new THREE.Group();
  readonly figures=new THREE.Group();
  readonly accents=new THREE.Group();
  readonly scoreLayer=new THREE.Group();
  readonly pulsesLayer=new THREE.Group();
  readonly shadowFloor:THREE.Mesh;
  readonly sun:THREE.DirectionalLight;
  readonly observer:ResizeObserver;
  readonly geom:Record<PieceKind,THREE.BufferGeometry>;
  readonly mats:Record<PieceKind,THREE.MeshStandardMaterial>;
  readonly slabGeom=new THREE.BoxGeometry(1,.125,1);
  readonly slabMat:THREE.MeshStandardMaterial;
  readonly surfaceGeom=new THREE.PlaneGeometry(1,1).rotateX(-PI/2);
  readonly surfaces=new Map<string,THREE.MeshStandardMaterial>();
  readonly imageTextures:THREE.Texture[]=[];
  readonly figureGeom=meepleGeometry();
  readonly standGeom=new THREE.CylinderGeometry(.053,.065,.028,20);
  readonly stemGeom=new THREE.CylinderGeometry(.035,.045,1,12);
  readonly figureMat=new THREE.MeshStandardMaterial({color:'#fff',roughness:.45,metalness:.06});
  readonly standMat=new THREE.MeshStandardMaterial({color:'#c7a46d',roughness:.48,metalness:.4});
  readonly pulseGeom=new THREE.RingGeometry(.72,1,40).rotateX(-PI/2);
  readonly lastTileMat=new THREE.LineBasicMaterial({color:'#f9d191',transparent:true,opacity:.85});
  readonly matrix=new THREE.Matrix4();
  readonly q=new THREE.Quaternion();
  readonly yAxis=new THREE.Vector3(0,1,0);
  readonly v=new THREE.Vector3();
  readonly scale=new THREE.Vector3();
  readonly white=new THREE.Color('#fff');
  gameProps:BoardProps=defaultProps;
  private boardHash='';
  private figureHash='';
  private lastHash='';
  private previousCompleted=new Set<string>();
  private previousPieces=new Set<string>();
  private previousTileKeys=new Set<string>();
  private first=true;
  private pulses:Pulse[]=[];
  private pose:CameraPose={x:0,z:0,yaw:DEFAULT_YAW,span:.97};
  private target:CameraPose={...this.pose};
  private baseSpan=.97;
  private manual=false;
  private arrivals=new Arrivals();
  private labels:WorldLabels;
  private motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
  private effects=true;
  private lowPower=navigator.hardwareConcurrency<=4 || ((navigator as Navigator & {deviceMemory?:number}).deviceMemory??8)<=4;
  private get reduced(){return !this.effects || this.motionQuery.matches;}
  private refreshMotion=()=>{
    if(this.reduced){
      this.arrivals.update(Infinity);
      this.labels.clear();
      this.clearPulses();
    }else if(this.gameProps.game)this.rebuildTerrain(this.gameProps.game);
    this.renderer.shadowMap.needsUpdate=true;
    this.invalidate();
  };
  setEffects(enabled:boolean){
    this.effects=enabled;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.lowPower||!enabled?1:1.5));
    this.refreshMotion();
  }
  private alive=true;
  private frame:number|null=null;
  private lastTime=0;
  private resizeW=0;
  private resizeH=0;
  private dragging:{id:number;x:number;y:number;orbit:boolean}|null=null;

  constructor(readonly host:HTMLDivElement,readonly maps:MaterialImages){
    const renderer=this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:!this.lowPower});
    this.labels=new WorldLabels(host);
    this.motionQuery.addEventListener('change',this.refreshMotion);
    renderer.setClearColor(0x000000,0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.lowPower?1:1.5));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
    const c=renderer.domElement;
    c.tabIndex=0;c.setAttribute('aria-label','3D Tile Kingdom tabletop. Drag to pan, Shift-drag to orbit, wheel to zoom.');
    c.addEventListener('pointerdown',this.pointerDown);c.addEventListener('pointermove',this.pointerMove);c.addEventListener('pointerup',this.pointerUp);c.addEventListener('pointercancel',this.pointerUp);c.addEventListener('lostpointercapture',this.pointerUp);c.addEventListener('wheel',this.wheel,{passive:false});c.addEventListener('keydown',this.keyDown);
    c.addEventListener('contextmenu',this.contextMenu);host.appendChild(c);
    this.scene.add(this.terrain,this.figures,this.accents,this.pulsesLayer,this.scoreLayer);
    this.scene.add(new THREE.HemisphereLight('#e3f5ff','#b3a68a',2.05));
    this.sun=new THREE.DirectionalLight('#fff0d5',3.1);
    this.sun.position.set(-5.4,8.5,4.7);this.sun.castShadow=true;
    const resolution=this.lowPower?768:1536;this.sun.shadow.mapSize.set(resolution,resolution);this.sun.shadow.bias=-.0002;this.sun.shadow.normalBias=.012;
    this.sun.shadow.camera.near=.1;this.sun.shadow.camera.far=45;
    this.scene.add(this.sun,this.sun.target);
    this.shadowFloor=new THREE.Mesh(new THREE.PlaneGeometry(260,260).rotateX(-PI/2),new THREE.ShadowMaterial({opacity:.34}));
    this.shadowFloor.position.y=-.086;this.shadowFloor.receiveShadow=true;this.scene.add(this.shadowFloor);
    const stoneMap=texture(maps.stone),roofMap=texture(maps.roof);
    if(stoneMap)this.imageTextures.push(stoneMap);if(roofMap)this.imageTextures.push(roofMap);
    if(stoneMap)stoneMap.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());if(roofMap)roofMap.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    this.terracotta=roofMap;
    const stone=(map:THREE.Texture|null=stoneMap)=>new THREE.MeshStandardMaterial({color:'#ffffff',map,roughness:.91});
    const flat=(roughness=.91)=>new THREE.MeshStandardMaterial({color:'#ffffff',roughness});
    this.geom={masonry:new THREE.BoxGeometry(1,1,1),roof:gableRoof(),turret:new THREE.CylinderGeometry(.5,.52,1,9),spire:new THREE.ConeGeometry(.5,1,8),wood:new THREE.BoxGeometry(1,1,1),trunk:new THREE.CylinderGeometry(.37,.5,1,6),foliage:new THREE.IcosahedronGeometry(.5,this.lowPower?0:1),dark:new THREE.BoxGeometry(1,1,1),brass:new THREE.BoxGeometry(1,1,1),banner:new THREE.BoxGeometry(1,1,1),stone:new THREE.BoxGeometry(1,1,1)};
    this.mats={masonry:stone(),roof:new THREE.MeshStandardMaterial({color:'#fff',map:roofMap,roughness:.85}),turret:stone(),spire:flat(.76),wood:flat(.87),trunk:flat(),foliage:new THREE.MeshStandardMaterial({color:'#fff',roughness:1,flatShading:true}),dark:flat(.93),brass:new THREE.MeshStandardMaterial({color:'#fff',roughness:.58,metalness:.36}),banner:flat(.88),stone:stone()};
    this.slabMat=new THREE.MeshStandardMaterial({map:woodGrain(),roughness:.93});
    this.observer=new ResizeObserver(this.resize);this.observer.observe(host);
    this.resize();
    host.dataset.textures=Object.values(maps).every(Boolean)?'ready':'partial';
  }
  private terracotta:THREE.Texture|null;
  resize=()=>{
    if(!this.alive)return;
    const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);
    if(w===this.resizeW&&h===this.resizeH)return;
    this.resizeW=w;this.resizeH=h;this.renderer.setSize(w,h,false);
    if(!this.manual)this.fit(false,this.first);else this.invalidate();
  };
  private invalidate(){
    if(!this.alive||this.frame!==null)return;this.lastTime=performance.now();this.frame=requestAnimationFrame(this.tick);
  }
  private applyCamera(){
    const a=this.pose.yaw,d=Math.max(12,this.pose.span*5.5),s=this.pose.span,aspect=this.resizeW/Math.max(1,this.resizeH);
    this.camera.left=-s*aspect;this.camera.right=s*aspect;this.camera.top=s;this.camera.bottom=-s;
    this.camera.far=Math.max(160,d*3.1);
    this.camera.position.set(this.pose.x+Math.sin(a)*Math.cos(ELEV)*d,.09+Math.sin(ELEV)*d,this.pose.z+Math.cos(a)*Math.cos(ELEV)*d);
    this.camera.lookAt(this.pose.x,.09,this.pose.z);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
  }
  private tick=(now:number)=>{
    this.frame=null;if(!this.alive)return;
    const dt=Math.min(300,Math.max(1,now-this.lastTime));this.lastTime=now;
    const t=this.reduced?1:1-Math.exp(-dt/100);
    for(const k of ['x','z','yaw','span'] as const)this.pose[k]+=(this.target[k]-this.pose[k])*t;
    const motion=Math.abs(this.target.x-this.pose.x)>.0005||Math.abs(this.target.z-this.pose.z)>.0005||Math.abs(this.target.yaw-this.pose.yaw)>.001||Math.abs(this.target.span-this.pose.span)>.0005;
    if(!motion)this.pose={...this.target};
    this.applyCamera();
    this.labels.project(this.camera,this.resizeW,this.resizeH,this.resizeH/(2*this.pose.span));
    if(this.arrivals.active){
      this.arrivals.update(dt);
      this.renderer.shadowMap.needsUpdate=!this.lowPower||!this.arrivals.active;
    }
    this.pulses=this.pulses.filter(p=>{
      p.age+=dt;
      if(p.age>=p.duration){this.pulsesLayer.remove(p.mesh);p.mesh.material.dispose();return false;}
      const t=p.age/p.duration,spread=this.reduced?1:.8+t*.85;
      p.mesh.scale.setScalar(p.size*spread);p.mesh.material.opacity=(this.reduced?.8:Math.min(1,t*9))*Math.min(1,(1-t)*2.5)*.8;return true;
    });
    const markerSize=Math.max(.15,Math.min(.7,15/Math.max(1,this.resizeH/(2*this.pose.span))));
    for(const sprite of this.scoreSprites)sprite.scale.set(markerSize,markerSize,1);
    this.renderer.render(this.scene,this.camera);
    this.host.dataset.renderer='three';
    this.host.dataset.cameraYaw=(this.target.yaw/PI*180).toFixed(2);
    this.host.dataset.cameraZoom=(this.baseSpan/this.target.span).toFixed(3);
    if(motion||this.pulses.length||this.arrivals.active)this.frame=requestAnimationFrame(this.tick);
  };
  private clearInstances(group:THREE.Group){
    for(const child of [...group.children]){
      group.remove(child);
      if(child instanceof THREE.InstancedMesh){this.arrivals.remove(child);child.dispose();}
      else if(child instanceof THREE.Line)child.geometry.dispose();
    }
  }
  private clearPulses(){
    for(const p of this.pulses){this.pulsesLayer.remove(p.mesh);p.mesh.material.dispose();}this.pulses=[];
  }
  private materialFor(id:string){
    const cached=this.surfaces.get(id);if(cached)return cached;
    const tex=new THREE.CanvasTexture(surfaceFor(id,this.maps,this.lowPower?256:512));tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy());
    const m=new THREE.MeshStandardMaterial({map:tex,color:'#fff',roughness:.95,metalness:0});
    this.surfaces.set(id,m);return m;
  }
  private transform(x:number,y:number,z:number,sx:number,sy:number,sz:number,yaw:number){
    this.v.set(x,y,z);this.scale.set(sx,sy,sz);this.q.setFromAxisAngle(this.yAxis,yaw);this.matrix.compose(this.v,this.q,this.scale);return this.matrix;
  }
  private addBatch(group:THREE.Group,geo:THREE.BufferGeometry,mat:THREE.Material,count:number,cast=true,receive=true):Figure{
    const mesh=new THREE.InstancedMesh(geo,mat,count);mesh.castShadow=cast;mesh.receiveShadow=receive;mesh.frustumCulled=false;group.add(mesh);return {mesh,count:0};
  }
  private append(f:Figure,x:number,y:number,z:number,sx:number,sy:number,sz:number,yaw:number,color?:string,textureTint=false){
    f.mesh.setMatrixAt(f.count,this.transform(x,y,z,sx,sy,sz,yaw));
    if(color){
      const c=new THREE.Color(color);
      if(textureTint)c.lerp(this.white,.36);
      f.mesh.setColorAt(f.count,c);
    }
    ++f.count;
  }
  private finishBatch(f:Figure){f.mesh.count=f.count;f.mesh.instanceMatrix.needsUpdate=true;if(f.mesh.instanceColor)f.mesh.instanceColor.needsUpdate=true;}
  private rebuildTerrain(game:PublicGame){
    this.clearInstances(this.terrain);
    this.labels.clear(true);
    let chimneys=0;
    const entering=(tile:PlacedTile)=>!this.first&&!this.reduced&&!this.previousTileKeys.has(key(tile));
    const count=game.board.length;
    if(!count)return;
    const slab=this.addBatch(this.terrain,this.slabGeom,this.slabMat,count,true,true);
    const ids=new Map<string,PlacedTile[]>(),counts=new Map<PieceKind,number>();
    for(const tile of game.board){
      const list=ids.get(tile.tileId)??[];list.push(tile);ids.set(tile.tileId,list);
      for(const p of miniatureFor(tile.tileId))counts.set(p.kind,(counts.get(p.kind)??0)+1);
      this.append(slab,tile.x,.0005,tile.y,1,1,1,0);
      if(entering(tile))this.arrivals.add(slab.mesh,slab.count-1,'tile');
    }
    this.finishBatch(slab);
    for(const [id,tiles] of ids){
      const b=this.addBatch(this.terrain,this.surfaceGeom,this.materialFor(id),tiles.length,false,true);
      for(const t of tiles){
        this.append(b,t.x,.066,t.y,1,1,1,-t.rotation*PI/2);
        if(entering(t))this.arrivals.add(b.mesh,b.count-1,'tile');
      }
      this.finishBatch(b);
    }
    const batches=new Map<PieceKind,Figure>();
    for(const [k,n] of counts){batches.set(k,this.addBatch(this.terrain,this.geom[k],this.mats[k],n,true,true));}
    for(const t of game.board){
      const animate=entering(t);
      const yaw=-t.rotation*PI/2,cs=Math.cos(yaw),sn=Math.sin(yaw);
      for(const p of miniatureFor(t.tileId)){
        const x=t.x+p.x*cs+p.z*sn,z=t.y-p.x*sn+p.z*cs;
        const batch=batches.get(p.kind)!;
        this.append(batch,x,p.y,z,p.sx,p.sy,p.sz,p.yaw+yaw,p.color,p.kind==='masonry'||p.kind==='roof'||p.kind==='stone'||p.kind==='turret');
        if(animate)this.arrivals.add(batch.mesh,batch.count-1,'building');
        if(!this.reduced&&!this.lowPower&&p.chimney&&chimneys<10){
          this.labels.chimney(x,p.y+p.sy/2,z,chimneys++*.81);
        }
      }
    }
    for(const f of batches.values())this.finishBatch(f);
    this.host.dataset.tileCount=String(game.board.length);
    this.host.dataset.miniatures=String([...counts.values()].reduce((a,b)=>a+b,0));
    this.configureShadows(game);
  }
  private configureShadows(game:PublicGame){
    if(!game.board.length)return;
    const xs=game.board.map(t=>t.x),zs=game.board.map(t=>t.y);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
    const x=(minX+maxX)/2,z=(minZ+maxZ)/2;
    const extent=Math.max(3,Math.hypot(maxX-minX+1,maxZ-minZ+1)*.76+1.25);
    this.sun.position.set(x-extent*.96,extent*1.76+3,z+extent*.74);this.sun.target.position.set(x,0,z);
    this.sun.shadow.camera.left=-extent;this.sun.shadow.camera.right=extent;this.sun.shadow.camera.top=extent;this.sun.shadow.camera.bottom=-extent;
    this.sun.shadow.camera.far=extent*5+12;this.sun.shadow.camera.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate=true;
  }
  private featureWorld(tile:PlacedTile,featureId:string):{x:number;z:number;standY:number}|null{
    const f=TILE_DEFS[tile.tileId]?.features.find(f=>f.id===featureId);if(!f)return null;
    const [x,z]=rotatePoint(featureAnchor(f),tile.rotation);
    return {x:tile.x+x/100-.5,z:tile.y+z/100-.5,standY:f.kind==='city'?.24:f.kind==='monastery'?.36:f.kind==='field'?.13:.075};
  }
  private rebuildFigures(game:PublicGame){
    this.clearInstances(this.figures);
    this.renderer.shadowMap.needsUpdate=true;
    const n=game.meeples.length;if(!n)return;
    const pieces=this.addBatch(this.figures,this.figureGeom,this.figureMat,n,true,true);
    const stands=this.addBatch(this.figures,this.standGeom,this.standMat,n,true,true);
    const stems=this.addBatch(this.figures,this.stemGeom,this.standMat,n,true,true);
    for(const m of game.meeples){
      const t=game.board.find(t=>t.x===m.x&&t.y===m.y);if(!t)continue;
      const pos=this.featureWorld(t,m.featureId);if(!pos)continue;
      const {x,z,standY}=pos,h=Math.max(.018,standY-.066);
      this.append(stems,x,.066+h/2,z,1,h,1,0);
      this.append(stands,x,standY+.012,z,1,1,1,0);
      const [sx,sy,sz]=m.piece==="large"?[.25,.25,.25]:m.piece==="pig"?[.22,.10,.15]:m.piece==="builder"?[.13,.25,.13]:[.18,.18,.18];
      this.append(pieces,x,standY+.025,z,sx,sy,sz,0,playerColor(m.player,this.gameProps.colors));
      if(!this.first&&!this.reduced&&!this.previousPieces.has([m.x,m.y,m.player,m.featureId,m.piece??'normal'].join(':'))){
        for(const batch of [stems,stands,pieces])this.arrivals.add(batch.mesh,batch.count-1,'figure');
      }
    }
    this.finishBatch(stems);this.finishBatch(stands);this.finishBatch(pieces);
    this.renderer.shadowMap.needsUpdate=true;
  }
  private makePulse(x:number,y:number,z:number,size:number,color='#ffcf70',duration=1450){
    if(this.reduced)return;
    const m=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.1,depthWrite:false,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(this.pulseGeom,m);mesh.position.set(x,y,z);mesh.scale.setScalar(size);
    this.pulsesLayer.add(mesh);this.pulses.push({mesh,age:0,duration,size});
  }
  private accentsFor(game:PublicGame){
    this.clearInstances(this.accents);
    if(game.lastPlaced){
      const {x,y:z}=game.lastPlaced,h=.073;
      const points=cornerSegments(1.2,12).flatMap(pair=>pair.map(([u,v])=>new THREE.Vector3(x+u/100-.5,h,z+v/100-.5)));
      const g=new THREE.BufferGeometry().setFromPoints(points);
      this.accents.add(new THREE.LineSegments(g,this.lastTileMat));
    }
  }
  private scoreHash='';
  private scoreSprites:THREE.Sprite[]=[];
  private scoreMats=new Map<string,THREE.SpriteMaterial>();
  private scoreMarkerMaterial(color:string){
    const cached=this.scoreMats.get(color);if(cached)return cached;
    const c=document.createElement('canvas');c.width=64;c.height=64;
    const ctx=c.getContext('2d')!;
    ctx.beginPath();ctx.arc(32,32,28,0,PI*2);ctx.fillStyle='#19262bcc';ctx.fill();
    ctx.beginPath();ctx.arc(32,32,23,0,PI*2);ctx.strokeStyle='#fff7dd';ctx.lineWidth=7;ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=4;ctx.stroke();
    ctx.beginPath();ctx.arc(32,32,7.3,0,PI*2);ctx.fillStyle=color;ctx.fill();
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
    const mat=new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
    this.scoreMats.set(color,mat);return mat;
  }
  private clearScore(){
    for(const child of [...this.scoreLayer.children]){
      this.scoreLayer.remove(child);
      if(child instanceof THREE.Sprite)continue; // shared marker textures disposed with scene
      if(child instanceof THREE.Mesh||child instanceof THREE.Line){child.geometry.dispose();child.material.dispose();}
    }
    this.scoreSprites=[];
  }
  private scoreRibbon(vertices:number[],a:number[],b:number[],width:number,height:number){
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<1e-8)return;
    const nx=-dz/l*width,nz=dx/l*width;
    const p=[a[0]+nx,height,a[1]+nz],q=[a[0]-nx,height,a[1]-nz],r=[b[0]+nx,height,b[1]+nz],s=[b[0]-nx,height,b[1]-nz];
    vertices.push(...p,...q,...r,...q,...s,...r);
  }
  private drawScore(props:BoardProps){
    this.clearScore();
    const board=props.game?.board??[],nodes=scoreNodes(board,props.scoreHighlight),context=scoreContextTiles(board,nodes,props.scoreContext);
    const strokes=new Map<string,number[]>(),cores:number[]=[],edges=new Map<string,THREE.Vector3[]>(),selectedTiles=new Set<string>();
    const corners=(t:{x:number;y:number},color:string)=>{
      const points=edges.get(color)??[];
      for(const pair of cornerSegments(1.2,12))for(const [x,z] of pair)points.push(new THREE.Vector3(t.x+x/100-.5,.076,t.y+z/100-.5));
      edges.set(color,points);
    };
    for(const t of context)corners(t,'#a8c6df');
    for(const n of nodes){
      const k=key(n.tile),{x,y:z}=n.tile;
      if(!selectedTiles.has(k)){corners(n.tile,n.color);selectedTiles.add(k);}
      const v=strokes.get(n.color)??[];
      for(const path of n.paths)for(let i=1;i<path.length;i++){
        const a=[x+path[i-1][0]/100-.5,z+path[i-1][1]/100-.5],b=[x+path[i][0]/100-.5,z+path[i][1]/100-.5];
        this.scoreRibbon(v,a,b,.035,.0715);this.scoreRibbon(cores,a,b,.008,.0725);
      }
      if(v.length)strokes.set(n.color,v);
      const sprite=new THREE.Sprite(this.scoreMarkerMaterial(n.color));sprite.renderOrder=40;
      const pos=this.featureWorld(n.tile,n.feature.id)!;
      sprite.position.set(pos.x,pos.standY+.035,pos.z);
      this.scoreLayer.add(sprite);this.scoreSprites.push(sprite);
    }
    const addRibbon=(v:number[],color:string,opacity:number,order:number)=>{
      if(!v.length)return;
      const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
      const mat=new THREE.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
      const mesh=new THREE.Mesh(geom,mat);mesh.renderOrder=order;this.scoreLayer.add(mesh);
    };
    for(const [color,v] of strokes)addRibbon(v,color,.7,10);
    addRibbon(cores,'#fff8cb',.94,11);
    for(const [color,points] of edges){
      const g=new THREE.BufferGeometry().setFromPoints(points);
      const m=new THREE.LineBasicMaterial({color,opacity:.85,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
      const line=new THREE.LineSegments(g,m);line.renderOrder=20;this.scoreLayer.add(line);
    }
    this.host.dataset.scoreHighlightCount=String(nodes.length);
    this.host.dataset.scoreContextCount=String(context.length);
  }

  sync(props:BoardProps){
    const previous=this.gameProps.game;
    this.gameProps=props;
    const game=props.game;if(!game){this.clearInstances(this.terrain);this.clearInstances(this.figures);this.clearInstances(this.accents);this.drawScore(props);this.scoreHash="";this.clearPulses();this.labels.clear();this.first=true;this.invalidate();return;}
    const bh=game.board.map(t=>[t.x,t.y,t.tileId,t.rotation].join(':')).join('|');
    const fh=game.meeples.map(t=>[t.x,t.y,t.player,t.featureId,t.piece??'normal',playerColor(t.player,props.colors)].join(':')).join('|');
    const last=game.lastPlaced?key(game.lastPlaced):'';
    const newKeys=new Set(game.board.map(key));
    // Reconnect snapshots may include many turns. Draw that state directly,
    // without replaying historical effects or announcing a combined score.
    if(newKeys.size<this.previousTileKeys.size || newKeys.size>this.previousTileKeys.size+1){
      this.first=true;this.manual=false;this.clearPulses();this.labels.clear();
      this.previousCompleted.clear();this.previousPieces.clear();
    }
    // The placement closes the feature, but the server awards points
    // only after choosing or skipping the meeple. Never predict the award.
    if(!this.first&&previous&&!this.reduced){
      const gains=game.players.flatMap(({id,score})=>{
        const old=previous.players.find(p=>p.id===id);
        return old&&score>old.score?[{color:playerColor(id,props.colors),delta:score-old.score}]:[];
      });
      const tile=game.lastPlaced??previous.lastPlaced??game.board.at(-1);
      if(tile&&gains.length)this.labels.flag(tile.x,tile.y,gains);
    }
    if(this.boardHash!==bh||this.first){
      this.rebuildTerrain(game);this.boardHash=bh;
      const completed=featureComponents(game.board).filter(c=>c.kind!=='field'&&c.complete);
      if(!this.first){
        // Only authoritative new placements or graph-completed features pulse.
        for(const t of game.board)if(!this.previousTileKeys.has(key(t)))this.makePulse(t.x,.077,t.y,.48,'#ecce8a',930);
        const closed=completed.filter(c=>!this.previousCompleted.has(c.key));
        const tile=game.lastPlaced??game.board.at(-1);
        if(tile&&closed.length&&!this.reduced)this.labels.flag(tile.x,tile.y);
        for(const c of closed)for(const node of c.nodes){
          const p=this.featureWorld(node.tile,node.feature.id);if(p)this.makePulse(p.x,p.standY+.015,p.z,.12,'#ffe294');
        }
      }
      this.previousCompleted=new Set(completed.map(c=>c.key));
      this.previousTileKeys=newKeys;
      if(!this.manual)this.fit(false,this.first);
    }
    if(this.figureHash!==fh||this.first){
      this.rebuildFigures(game);this.figureHash=fh;
      const current=new Set<string>();
      for(const m of game.meeples){
        const id=[m.x,m.y,m.player,m.featureId,m.piece??'normal'].join(':');current.add(id);
        if(!this.first&&!this.previousPieces.has(id)){
          const t=game.board.find(t=>t.x===m.x&&t.y===m.y),p=t&&this.featureWorld(t,m.featureId);
          if(p)this.makePulse(p.x,p.standY+.023,p.z,.10,playerColor(m.player,props.colors),1000);
        }
      }
      this.previousPieces=current;
    }
    if(this.lastHash!==last||this.first){this.accentsFor(game);this.lastHash=last;}
    const sh=JSON.stringify([bh,props.scoreHighlight??[],props.scoreContext??[]]);
    if(this.scoreHash!==sh||this.first){this.drawScore(props);this.scoreHash=sh;}
    this.first=false;this.invalidate();
  }
  fit(resetOrbit=false,immediate=false){
    this.manual=false;
    if(resetOrbit)this.target.yaw=DEFAULT_YAW;
    const board=this.gameProps.game?.board??[];
    // Fit the projected tiles, excluding empty corners of sparse layouts.
    const yaw=this.target.yaw,cs=Math.cos(yaw),sn=Math.sin(yaw);
    const centers=board.length?board:[{x:0,y:0}];
    const u=centers.map(t=>t.x*cs-t.y*sn),v=centers.map(t=>t.x*sn+t.y*cs);
    const midU=(Math.min(...u)+Math.max(...u))/2,midV=(Math.min(...v)+Math.max(...v))/2;
    const extent=Math.abs(cs)+Math.abs(sn);
    const width=Math.max(...u)-Math.min(...u)+extent;
    const height=(Math.max(...v)-Math.min(...v)+extent)*Math.sin(ELEV)+.5*Math.cos(ELEV);
    const aspect=this.resizeW/Math.max(1,this.resizeH);
    const span=Math.max(.76,width/(2*Math.max(.2,aspect)*.88),height/(2*.88));
    this.target={x:midU*cs+midV*sn,z:midV*cs-midU*sn,yaw,span};
    this.baseSpan=span;
    if(immediate)this.pose={...this.target};
    this.invalidate();
  }
  zoom(multiplier:number){
    this.manual=true;this.target.span=clamp(this.target.span/multiplier,.45,60);this.invalidate();
  }
  orbit(delta:number){
    this.target.yaw+=delta;
    if(!this.manual)this.fit(false);
    this.invalidate();
  }
  panPixels(dx:number,dy:number){
    const ratio=2*this.target.span/Math.max(1,this.resizeH),a=this.target.yaw;
    this.manual=true;
    this.target.x+=(-dx*Math.cos(a)-dy*Math.sin(a)/Math.sin(ELEV))*ratio;
    this.target.z+=(dx*Math.sin(a)-dy*Math.cos(a)/Math.sin(ELEV))*ratio;
    this.invalidate();
  }
  private pointerDown=(e:PointerEvent)=>{
    if(e.button!==0&&e.button!==1&&e.button!==2)return;
    this.dragging={id:e.pointerId,x:e.clientX,y:e.clientY,orbit:e.shiftKey||e.button===2};
    try{this.renderer.domElement.setPointerCapture(e.pointerId);}catch{/* fallback */}
    e.preventDefault();
  };
  private pointerMove=(e:PointerEvent)=>{
    const d=this.dragging;if(!d||d.id!==e.pointerId)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;d.x=e.clientX;d.y=e.clientY;
    if(d.orbit)this.orbit(-dx*.008);else this.panPixels(dx,dy);
  };
  private pointerUp=(e:PointerEvent)=>{if(this.dragging?.id===e.pointerId)this.dragging=null;};
  private contextMenu=(e:MouseEvent)=>e.preventDefault();
  private wheel=(e:WheelEvent)=>{e.preventDefault();this.zoom(Math.exp(-clamp(e.deltaY,-150,150)*.0024));};
  private keyDown=(e:KeyboardEvent)=>{
    if(e.key==='+'||e.key==='=')this.zoom(1.2);else if(e.key==='-')this.zoom(.83);else if(e.key==='Home')this.fit(true);
    else if(e.key==='ArrowLeft')this.panPixels(35,0);else if(e.key==='ArrowRight')this.panPixels(-35,0);else if(e.key==='ArrowUp')this.panPixels(0,35);else if(e.key==='ArrowDown')this.panPixels(0,-35);
    else if(e.key.toLowerCase()==='q')this.orbit(-PI/4);else if(e.key.toLowerCase()==='e')this.orbit(PI/4);else return;e.preventDefault();
  };
  dispose(){
    this.alive=false;this.labels.clear();this.motionQuery.removeEventListener('change',this.refreshMotion);this.observer.disconnect();if(this.frame!==null)cancelAnimationFrame(this.frame);this.frame=null;
    const c=this.renderer.domElement;
    c.removeEventListener('pointerdown',this.pointerDown);c.removeEventListener('pointermove',this.pointerMove);c.removeEventListener('pointerup',this.pointerUp);c.removeEventListener('pointercancel',this.pointerUp);c.removeEventListener('lostpointercapture',this.pointerUp);c.removeEventListener('wheel',this.wheel);c.removeEventListener('keydown',this.keyDown);c.removeEventListener('contextmenu',this.contextMenu);
    this.clearInstances(this.terrain);this.clearInstances(this.figures);this.clearInstances(this.accents);this.clearPulses();
    Object.values(this.geom).forEach(g=>g.dispose());Object.values(this.mats).forEach(m=>m.dispose());
    this.slabGeom.dispose();this.slabMat.map?.dispose();this.slabMat.dispose();this.surfaceGeom.dispose();this.figureGeom.dispose();this.standGeom.dispose();this.stemGeom.dispose();this.figureMat.dispose();this.standMat.dispose();this.pulseGeom.dispose();this.lastTileMat.dispose();
    this.surfaces.forEach(m=>{m.map?.dispose();m.dispose();});this.imageTextures.forEach(t=>t.dispose());this.shadowFloor.geometry.dispose();(this.shadowFloor.material as THREE.Material).dispose();this.sun.shadow.map?.dispose();
    this.clearScore();
    this.scoreMats.forEach(m=>{m.map?.dispose();m.dispose()});this.scoreMats.clear();
    this.renderer.dispose();c.remove();
  }
}
