import * as T from 'three';
import {center,worldPoint,type PublicIsland} from '../../../../packages/games/island-traders/src';
import {Workshop,recycle} from './parts';
import {landscape,pieces,raincloud} from './models';
import {ocean} from './ocean';

export interface BoardState {
  game:PublicIsland;
  colors:Record<string,string>;
  motion:boolean;
}

const defaultYaw=Math.PI/12, defaultTilt=.77;
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));

/** One WebGL context per shared screen. Only player pieces change on a turn. */
export function createIslandWorld(canvas:HTMLCanvasElement,overlay:HTMLElement,initial:BoardState){
  const small=navigator.hardwareConcurrency<=4||devicePixelRatio>2;
  const renderer=new T.WebGLRenderer({canvas,antialias:!small,alpha:false,powerPreference:'low-power'});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,4,-4,.1,65);
  const shop=new Workshop(),island=initial.game.island;
  const {terrain,rotors,ships}=landscape(island,shop);
  const sea=ocean(island,small);
  const cloud=raincloud(shop);
  const sun=new T.DirectionalLight('#fff1d2',2.03);
  sun.position.set(-5.6,9,3.8);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(small?768:1536);
  const shadowExtent=island.tiles.length>19?8:5.5;
  Object.assign(sun.shadow.camera,{left:-shadowExtent,right:shadowExtent,top:shadowExtent,bottom:-shadowExtent,near:1,far:23});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00035;
  sun.shadow.normalBias=.012;
  sun.shadow.radius=2;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  scene.add(terrain,...rotors,ships,cloud,sea.sea,sun,new T.HemisphereLight('#fff9ec','#c0d8dd',1.83));

  // Labels are projected from the same world positions as the three-dimensional pieces.
  const markers=island.tiles.flatMap(tile=>{
    if(tile.number===null)return [];
    const el=overlay.ownerDocument.createElement('span');
    el.className='isle-number';
    el.dataset.tile=tile.id;
    el.dataset.hot=String(tile.number===6||tile.number===8);
    el.textContent=String(tile.number);
    overlay.appendChild(el);
    const pos=center(tile);
    return [{tile,el,anchor:new T.Vector3(pos.x,.057,pos.y)}];
  });
  const rim=Object.values(island.vertices).filter(v=>v.coastal).map(worldPoint);
  let state=initial,width=0,height=0,ppu=0;
  let yaw=defaultYaw,tilt=defaultTilt,zoom=1,panX=0,panY=0;
  let angle=yaw,targetZoom=zoom,drag:{x:number;y:number;pan:boolean}|null=null;
  let changed=true,stopped=false,frame=0,last=0,clock=0,slow=small,slowFrames=0;
  let previous=new Map<string,string>(),group:T.Group|undefined,newPieces:T.Group|undefined;
  let builtAt=0,boot=true;

  function layout(){
    const a=Math.sin(yaw),b=Math.cos(yaw),s=Math.sin(tilt);
    const extent=Math.max(...rim.map(p=>Math.abs(p.x*a+p.y*b)));
    const halfWidth=Math.max(...rim.map(p=>Math.abs(p.x*b-p.y*a)));
    const span=Math.max(2*extent*s+.935,(2*halfWidth+.88)*height/width)/zoom;
    ppu=height/span;
    const w=width/(2*ppu),h=span/2;
    const limitX=Math.max(0,halfWidth+.36-w),limitY=Math.max(0,extent*s+.51-h);
    panX=clamp(panX,-limitX,limitX);
    panY=clamp(panY,-limitY,limitY);
    Object.assign(camera,{left:-w+panX,right:w+panX,top:h+panY,bottom:-h+panY});
    const d=19*Math.cos(tilt);
    camera.position.set(a*d,19*s+.115,b*d);
    camera.lookAt(0,.115,0);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const screen=new T.Vector3();
    overlay.style.setProperty('--token',clamp(ppu*.421,20,62).toFixed(2)+'px');
    for(const {tile,el,anchor} of markers){
      screen.copy(anchor).project(camera);
      // Keep the number off the roofs at the near corners of this hex.
      // Work in camera space so clearance holds while the board rotates.
      let x=.05*b-.41*a,y=s*(.05*a+.41*b);
      for(const id of tile.vertices){
        const building=state.game.buildings[id];
        if(!building)continue;
        const v=worldPoint(island.vertices[id]);
        const dx=v.x-anchor.x,dz=v.y-anchor.z;
        const bx=b*dx-a*dz,base=s*(a*dx+b*dz);
        const by=clamp(y,base-Math.cos(tilt)*(building.kind==='town'?.79:.47),base);
        const distance=Math.hypot(x-bx,y-by);
        if(distance<.47){
          const factor=(.47-distance)/Math.max(.05,distance);
          x+=(x-bx)*factor;
          y+=(y-by)*factor;
        }
      }
      const limit=Math.max(1,Math.hypot(x,y/s)/.56);
      el.style.left=((1+screen.x)*width/2+ppu*x/limit).toFixed(2)+'px';
      el.style.top=((1-screen.y)*height/2+ppu*y/limit).toFixed(2)+'px';
    }
    changed=false;
  }

  function resize(){
    width=Math.max(canvas.clientWidth,1);height=Math.max(canvas.clientHeight,1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,slow?1:1.55,Math.sqrt(2350000/(width*height))));
    renderer.setSize(width,height,false);
    changed=true;
    invalidate();
  }
  function invalidate(){
    if(!stopped&&!frame&&!document.hidden)frame=requestAnimationFrame(draw);
  }
  function update(input:BoardState){
    const {game,colors,motion}=input;
    state=input;
    const next=new Map<string,string>();
    for(const [id,player] of Object.entries(game.roads))next.set(id,colors[player]);
    for(const [id,b] of Object.entries(game.buildings))next.set(id,b.kind+colors[b.owner]);
    const fresh=new Set([...next.keys()].filter(k=>previous.get(k)!==next.get(k)));
    if(boot||fresh.size||next.size!==previous.size){
      if(group)recycle(group);
      if(newPieces)recycle(newPieces);
      const pop=!boot&&motion&&fresh.size>0;
      group=pieces(game,colors,shop,id=>!pop||!fresh.has(id));
      newPieces=pop?pieces(game,colors,shop,id=>fresh.has(id)):undefined;
      scene.add(group);
      if(newPieces)scene.add(newPieces);
      builtAt=clock;
      previous=next;
      changed=true;
      boot=false;
      renderer.shadowMap.needsUpdate=true;
    }
    const storm=island.tiles.find(t=>t.id===game.stormTile);
    cloud.visible=!!storm;
    if(storm){
      const p=center(storm);
      cloud.position.set(p.x,.69,p.y+.055);
    }
    const total=game.dice?game.dice[0]+game.dice[1]:0;
    for(const {tile,el} of markers){
      el.classList.toggle('is-producing',tile.number===total&&tile!==storm);
      el.classList.toggle('is-blocked',tile===storm);
    }
    canvas.dataset.roads=String(Object.keys(game.roads).length);
    canvas.dataset.buildings=String(Object.keys(game.buildings).length);
    canvas.dataset.storm=storm?.id??'';
    invalidate();
  }

  function draw(now:number){
    frame=0;
    if(stopped||document.hidden)return;
    const elapsed=now-last;
    const orbit=Math.abs(angle-yaw)>.0005||Math.abs(zoom-targetZoom)>.0005;
    const smooth=state.motion;
    if(smooth&&!changed&&!drag&&!orbit&&elapsed<(slow?62:32)){invalidate();return}
    const dt=clamp(elapsed/1000,0,.085);
    if(!slow&&last&&elapsed>92){
      if(++slowFrames>18){slow=true;resize()}
    }else if(slowFrames>0)slowFrames--;
    last=now;
    if(smooth)clock+=dt;
    if(orbit||angle!==yaw||targetZoom!==zoom){
      const blend=orbit&&smooth&&!drag?1-Math.exp(-13*dt):1;
      yaw+=(angle-yaw)*blend;
      zoom+=(targetZoom-zoom)*blend;
      changed=true;
    }
    if(changed)layout();
    if(smooth){
      for(const [i,mill] of rotors.entries())mill.rotation.z-=dt*(.52+i*.062);
      ships.position.y=Math.sin(clock*1.35)*.019;
      ships.rotation.z=.003*Math.sin(clock*1.9);
      if(cloud.visible)cloud.position.y=.69+.033*Math.sin(clock*1.67);
      sea.animate(clock);
    }
    if(newPieces){
      const t=smooth?Math.min(1,(clock-builtAt)/.49):1;
      newPieces.position.y=.72*(1-t)**3-.049*Math.sin(t*Math.PI*3)*(1-t);
      if(t===1){newPieces.position.y=0;renderer.shadowMap.needsUpdate=true}
    }
    renderer.render(scene,camera);
    if(newPieces&&newPieces.position.y===0){
      group?.add(newPieces);
      newPieces=undefined;
    }
    if(smooth||orbit)invalidate();
  }

  function turn(direction:number){
    angle+=direction*Math.PI/6;
    panX=0;panY=0;invalidate();
  }
  function magnify(step:number){
    targetZoom=clamp(targetZoom+step*.25,1,1.75);
    invalidate();
  }
  function reset(){
    yaw=Math.atan2(Math.sin(yaw-defaultYaw),Math.cos(yaw-defaultYaw))+defaultYaw;
    angle=defaultYaw;tilt=defaultTilt;targetZoom=1;panX=0;panY=0;changed=true;invalidate();
  }
  function start(e:PointerEvent){
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,pan:targetZoom>1&&!e.shiftKey};
  }
  function move(e:PointerEvent){
    if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(drag.pan){
      panX-=dx/ppu;panY+=dy/ppu;
    }else{
      angle=yaw-dx*.007;
      tilt=clamp(tilt+dy*.004,.61,1.24);
    }
    drag.x=e.clientX;drag.y=e.clientY;
    changed=true;invalidate();
  }
  const stop=()=>{drag=null};
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener('visibilitychange',invalidate);
  canvas.addEventListener('pointerdown',start);
  canvas.addEventListener('pointermove',move);
  canvas.addEventListener('lostpointercapture',stop);
  resize();update(initial);
  canvas.dataset.tiles=String(island.tiles.length);

  return {update,turn,magnify,reset,dispose(){
    stopped=true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener('visibilitychange',invalidate);
    canvas.removeEventListener('pointerdown',start);
    canvas.removeEventListener('pointermove',move);
    canvas.removeEventListener('lostpointercapture',stop);
    overlay.replaceChildren();
    recycle(scene);
    sea.dispose();shop.dispose();sun.shadow.dispose();renderer.dispose();
  }};
}

export type IslandWorld=ReturnType<typeof createIslandWorld>;
