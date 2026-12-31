import { useEffect, useRef, useState } from 'react';
import { Application, Container, Graphics, Sprite, Texture, Text } from 'pixi.js';
import { TILE_DEFS, featureComponents, type PlacedTile } from '../../../../packages/games/tile-kingdom/src/index';
import { featureAnchor, rotatePoint, tileCanvas, TILE_SIZE } from './art';
import { cornerSegments } from './roads';
import {scoreNodes,scoreContextTiles} from './scoreGeometry';
import type { BoardProps, Position } from './Board';

const size=TILE_SIZE;
function cornerHighlight(g:Graphics,x:number,y:number,color:string,width:number,alpha:number){
  for(const [a,b] of cornerSegments(1.5,12)){
    g.moveTo(x+a[0],y+a[1]).lineTo(x+b[0],y+b[1]).stroke({color,width,alpha});
  }
  return g;
}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const key=({x,y}:Position)=>`${x},${y}`;
function frontier(board:PlacedTile[]):Position[]{
  const occupied=new Set(board.map(key)),seen=new Map<string,Position>();
  for(const t of board)for(const d of [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]){
    const p={x:t.x+d.x,y:t.y+d.y};if(!occupied.has(key(p)))seen.set(key(p),p);
  }
  return [...seen.values()];
}
const colorNames:Record<string,string>={red:'#c9514f',blue:'#448ac7',green:'#509659',yellow:'#e9be50',purple:'#8f6ece',orange:'#dc8842',teal:'#44a3a2',pink:'#ce7796'};
const colorFor=(p:string,colors?:Record<string,string>)=>{
  const c=colors?.[p] ?? '#d6a64f';return colorNames[c.toLowerCase()] ?? c;
};
function marker(color:string,selected=false):Graphics {
  const g=new Graphics();
  // Carved wooden tabletop piece: a warm brass footing, coloured lacquer,
  // crisp silhouette and subtle light rather than a flat avatar badge.
  g.ellipse(2.8,5,13.2,9.3).fill({color:'#293022',alpha:.32});
  g.ellipse(0,6.6,11.3,5.6).fill('#443e2b').stroke({color:'#e4c486',width:1.15});
  g.ellipse(0,5.7,9.4,4.1).fill('#a78b53').stroke({color:'#655239',width:.75});
  const body=[-3.1,-13.1,3.1,-13.1,5.3,-9.6,4.1,-6.7,8.5,-4.8,10.6,-1.7,8.4,.8,4.9,-1.3,4.7,3.2,6.6,7.8,1.3,7.8,0,4.2,-1.3,7.8,-6.6,7.8,-4.7,3.2,-4.9,-1.3,-8.4,.8,-10.6,-1.7,-8.5,-4.8,-4.1,-6.7,-5.3,-9.6];
  g.poly(body.map((v,i)=>v+(i%2?1.7:1.4))).fill({color:'#383321',alpha:.9});
  g.poly(body).fill(color).stroke({color:'#352d22',width:1.45});
  g.moveTo(-2.2,-11.8).lineTo(-4,-9.5).lineTo(-2.8,-6.7).lineTo(-8,-3.9).lineTo(-9,-2.1).stroke({color:'#fff4d0',width:.95,alpha:.72});
  g.moveTo(-3.2,-.25).lineTo(-3.4,3.05).lineTo(-4.6,6.4).stroke({color:'#fff5da',width:.8,alpha:.52});
  g.moveTo(2.8,-5.1).lineTo(2.3,.3).lineTo(3.2,4.8).stroke({color:'#2d261d',width:.75,alpha:.4});
  g.circle(-1.5,-10.2,1.15).fill({color:'#fff1d2',alpha:.45});
  if(selected)g.ellipse(0,0,14.4,15.2).stroke({width:2.6,color:'#f8d77f'});
  return g;
}
type Entering = {sprite:Sprite,age:number,base:number};
class BoardScene {
  world=new Container();
  terrain=new Container();
  overlay=new Container();
  scoreOverlay=new Container();
  effects=new Container();
  highlights:{graphic:Graphics;age:number}[]=[];
  previousCompleted=new Set<string>();
  previousMeeples=new Set<string>();
  camera={x:0,y:0,scale:1};
  target={x:0,y:0,scale:1};
  width=0;
  height=0;
  prevKeys=new Set<string>();
  entering:Entering[]=[];
  manual=false;
  initialized=false;
  props:BoardProps={game:null};
  pointers=new Map<number,Position>();
  lastPointer:Position|null=null;
  startPointer:Position|null=null;
  moved=false;
  lastPinch=0;
  lastPinchCenter:Position|null=null;
  constructor(readonly app:Application,private readonly host:HTMLElement,private readonly latest:()=>BoardProps) {
    this.world.addChild(this.terrain,this.effects,this.overlay,this.scoreOverlay);app.stage.addChild(this.world);
    app.stop();
    const canvas=app.canvas;
    canvas.addEventListener('pointerdown',this.pointerDown);
    canvas.addEventListener('pointermove',this.pointerMove);
    canvas.addEventListener('pointerup',this.pointerUp);
    canvas.addEventListener('pointercancel',this.pointerCancel);
    canvas.addEventListener('lostpointercapture',this.pointerCancel);
    canvas.addEventListener('wheel',this.wheel,{passive:false});
    canvas.addEventListener('keydown',this.keyDown);
    canvas.tabIndex=0;
    canvas.setAttribute('aria-label','Tile Kingdom board. Drag to move, scroll to zoom, tap a highlighted square.');
    const resize=()=>this.resize();this.observer=new ResizeObserver(resize);this.observer.observe(host);
    this.resize();
  }
  observer:ResizeObserver;
  frame:number|null=null;
  lastTime=0;
  private readonly motion=typeof matchMedia!=='undefined'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  get reducedMotion(){return this.motion?.matches??false}
  invalidate(){
    if(this.frame!==null)return;
    this.lastTime=performance.now();
    this.frame=requestAnimationFrame(this.tick);
  }
  resize(){
    const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);
    if(w===this.width&&h===this.height)return;
    const dx=(w-this.width)/2,dy=(h-this.height)/2;
    this.width=w;this.height=h;
    this.app.renderer.resize(w,h);
    if(this.manual){this.camera.x+=dx;this.camera.y+=dy;this.target.x+=dx;this.target.y+=dy;}else this.fit(!this.initialized);
    this.applyCamera();this.invalidate();
  }
  applyCamera(){this.world.scale.set(this.camera.scale);this.world.position.set(this.camera.x,this.camera.y);for(const mark of this.scoreMarks)mark.scale.set(Math.max(1,.68/this.camera.scale));}
  tick=(now:number)=> {
    this.frame=null;
    const ms=Math.min(Math.max(1,now-this.lastTime),80);this.lastTime=now;
    const ease=this.reducedMotion?1:1-Math.pow(.003,ms/1000);
    for(const k of ['x','y','scale'] as const)this.camera[k]+=(this.target[k]-this.camera[k])*ease;
    const animating=Math.abs(this.camera.x-this.target.x)>.15||Math.abs(this.camera.y-this.target.y)>.15||Math.abs(this.camera.scale-this.target.scale)>.0005;
    if(!animating)this.camera={...this.target};
    this.applyCamera();
    this.entering=this.entering.filter(e=>{
      e.age+=ms;const t=this.reducedMotion?1:clamp(e.age/230,0,1);const s=e.base*(.82+.18*(1-(1-t)*(1-t)));
      e.sprite.scale.set(s);e.sprite.alpha=.4+.6*t;return t<1;
    });
    this.highlights=this.highlights.filter(effect=>{
      effect.age+=ms;
      const t=effect.age/1500;
      if(t>=1){effect.graphic.destroy();return false;}
      effect.graphic.alpha=this.reducedMotion?.8:Math.min(1,t*12)*Math.min(1,(1-t)*2.8);
      return true;
    });
    this.app.render();
    if(animating||this.entering.length||this.highlights.length)this.frame=requestAnimationFrame(this.tick);
  };
  destroy(){
    this.observer.disconnect();if(this.frame!==null)cancelAnimationFrame(this.frame);this.frame=null;
    const canvas=this.app.canvas;
    canvas.removeEventListener('pointerdown',this.pointerDown);
    canvas.removeEventListener('pointermove',this.pointerMove);
    canvas.removeEventListener('pointerup',this.pointerUp);
    canvas.removeEventListener('pointercancel',this.pointerCancel);
    canvas.removeEventListener('lostpointercapture',this.pointerCancel);
    canvas.removeEventListener('wheel',this.wheel);canvas.removeEventListener('keydown',this.keyDown);
  }
  clearLayer(layer:Container){for(const c of layer.removeChildren())c.destroy();}
  sprite(tile:PlacedTile){
    const texture=Texture.from(tileCanvas(tile.tileId));
    const s=new Sprite(texture);
    s.anchor.set(.5);
    s.width=size;s.height=size;
    s.position.set(tile.x*size+size/2,tile.y*size+size/2);
    s.rotation=tile.rotation*Math.PI/2;
    return s;
  }
  private scoreMarks:Graphics[]=[];
  private drawScore(props:BoardProps){
    this.clearLayer(this.scoreOverlay);this.scoreMarks=[];
    const board=props.game?.board??[],nodes=scoreNodes(board,props.scoreHighlight),context=scoreContextTiles(board,nodes,props.scoreContext);
    const paths=new Graphics(),selectedTiles=new Set<string>();
    for(const tile of context)cornerHighlight(paths,tile.x*size,tile.y*size,'#a8c6df',2,.72);
    for(const n of nodes){
      const x=n.tile.x*size,y=n.tile.y*size,k=key(n.tile);
      if(!selectedTiles.has(k)){cornerHighlight(paths,x,y,n.color,2.4,.86);selectedTiles.add(k);}
      for(const path of n.paths){
        if(!path.length)continue;
        paths.moveTo(x+path[0][0],y+path[0][1]);path.slice(1).forEach(([a,b])=>paths.lineTo(x+a,y+b));
        paths.stroke({color:n.color,width:7,alpha:.60,cap:'round',join:'round'});
        paths.moveTo(x+path[0][0],y+path[0][1]);path.slice(1).forEach(([a,b])=>paths.lineTo(x+a,y+b));
        paths.stroke({color:'#fff8cb',width:1.55,alpha:.94,cap:'round',join:'round'});
      }
    }
    this.scoreOverlay.addChild(paths);
    for(const n of nodes){
      const marker=new Graphics().circle(0,0,9.3).fill({color:'#19262b',alpha:.78})
        .circle(0,0,7.15).stroke({color:'#fff7dd',width:3.1})
        .circle(0,0,7.15).stroke({color:n.color,width:1.9})
        .circle(0,0,2.5).fill(n.color);
      marker.position.set(n.tile.x*size+n.anchor[0],n.tile.y*size+n.anchor[1]);
      this.scoreOverlay.addChild(marker);this.scoreMarks.push(marker);
    }
    this.host.dataset.scoreHighlightCount=String(nodes.length);
    this.host.dataset.scoreContextCount=String(context.length);
  }

  sync(props:BoardProps){
    const previous=this.props.selected;
    this.props=props;
    this.drawScore(props);
    const game=props.game;
    this.clearLayer(this.overlay);
    if(!game){this.entering=[];this.clearLayer(this.terrain);this.prevKeys.clear();this.previousCompleted.clear();this.previousMeeples.clear();this.clearLayer(this.effects);this.highlights=[];this.manual=false;this.initialized=false;this.invalidate();return;}
    const newKeys=new Set(game.board.map(key));
    if(newKeys.size<this.prevKeys.size){this.manual=false;this.previousCompleted.clear();this.previousMeeples.clear();this.clearLayer(this.effects);this.highlights=[];}
    const boardChanged=newKeys.size!==this.prevKeys.size||[...newKeys].some(k=>!this.prevKeys.has(k));
    if(boardChanged||!this.initialized){
      const completed=featureComponents(game.board).filter(c=>c.kind!=='field'&&c.complete);
      if(!this.reducedMotion&&this.initialized&&newKeys.size>=this.prevKeys.size)for(const component of completed){
        if(this.previousCompleted.has(component.key))continue;
        const glow=new Graphics();
        for(const node of component.nodes){
          const tile=node.tile,f=node.feature;
          const [x,y]=rotatePoint(featureAnchor(f),tile.rotation);
                    const gx=tile.x*size+x,gy=tile.y*size+y;
          glow.circle(gx,gy,17).fill({color:'#ffdc73',alpha:.22}).stroke({width:1.7,color:'#fff5bd',alpha:.97});
          glow.circle(gx,gy,12.5).stroke({width:.6,color:'#f8e8ad',alpha:.96});
          cornerHighlight(glow,tile.x*size,tile.y*size,'#e6b958',2.1,.78);
          for(let i=0;i<8;i++){
            const a=i*Math.PI/4,u=Math.cos(a),v=Math.sin(a);
            glow.moveTo(gx+u*19,gy+v*19).lineTo(gx+u*23,gy+v*23).stroke({width:1.15,color:'#fff4c2',alpha:.94});
          }
        }
        glow.alpha=.2;this.effects.addChild(glow);this.highlights.push({graphic:glow,age:0});
      }
      this.previousCompleted=new Set(completed.map(c=>c.key));
      this.entering=[];this.clearLayer(this.terrain);
      const shadows=new Graphics(),edge=new Graphics();
      for(const tile of game.board){
        const x=tile.x*size,y=tile.y*size;
        shadows.roundRect(x+5,y+7,size,size,2);
        edge.roundRect(x+.6,y+2.6,size-1,size+1.5,1.6);
      }
      shadows.fill({color:'#172117',alpha:.52});edge.fill('#746441').stroke({color:'#352f20',width:.81});
      this.terrain.addChild(shadows,edge);
      for(const tile of game.board){
        const sprite=this.sprite(tile);this.terrain.addChild(sprite);
        if(!this.reducedMotion&&this.initialized&&!this.prevKeys.has(key(tile))){
          const base=sprite.scale.x;sprite.scale.set(base*.82);sprite.alpha=.4;
          this.entering.push({sprite,age:0,base});
        }
      }
    }
    const selected=props.selected;
    if(game.phase==='tile'&&game.currentTile){
      const rotation=props.rotation??0;
      const hints=new Graphics();
      let spot=0;
      if(props.hints!==false)for(const p of game.legalPlacements){
        if(p.rotation!==rotation)continue;
        spot++;
        const isSelected=!!selected&&selected.x===p.x&&selected.y===p.y;
        const x=p.x*size,y=p.y*size;
        if(isSelected)continue;
        hints.roundRect(x+4,y+4,size-8,size-8,10)
          .fill({color:'#e4fff1',alpha:.17})
          .stroke({color:'#dbffec',width:2.5,alpha:.95});
        const label=new Text({text:String(spot),style:{fontFamily:'system-ui',fontWeight:'bold',fontSize:35,fill:'#fffbe5'}});
        label.anchor.set(.5);
        label.position.set(x+size/2,y+size/2);
        this.overlay.addChild(label);
      }
      if(props.hints===false&&props.onSelect){
        for(const p of frontier(game.board)){
          hints.roundRect(p.x*size+4,p.y*size+4,size-8,size-8,8).stroke({color:'#d9eee8',width:2,alpha:.6});
        }
      }
      this.overlay.addChild(hints);
      if(selected&&game.legalPlacements.some(p=>p.x===selected.x&&p.y===selected.y&&p.rotation===rotation)){
        const ghost=this.sprite({...selected,tileId:game.currentTile,rotation});ghost.alpha=.94;
        this.overlay.addChild(ghost);
        this.overlay.addChild(cornerHighlight(new Graphics(),selected.x*size,selected.y*size,'#fffde6',4,1));
      }
    }
    if(game.lastPlaced){
      const {x,y}=game.lastPlaced;
      const border=cornerHighlight(new Graphics(),x*size,y*size,'#f8dc92',2,.73);
      this.overlay.addChild(border);
    }
    const currentMeeples=new Set<string>();
    for(const m of game.meeples){
      const mk=[m.x,m.y,m.player,m.featureId,m.piece??'normal'].join(':');currentMeeples.add(mk);
      const tile=game.board.find(t=>t.x===m.x&&t.y===m.y);
      const f=tile&&TILE_DEFS[tile.tileId]?.features.find(f=>f.id===m.featureId);
      if(!tile||!f)continue;
      const [x,y]=rotatePoint(featureAnchor(f),tile.rotation);
      const color=colorFor(m.player,props.colors);
      const piece=m.piece==="pig"?new Graphics().ellipse(0,0,9,6).fill(color).stroke({color:'#3b3023',width:1.5}).circle(8,0,4).fill(color).stroke({color:'#3b3023',width:1}):m.piece==="builder"?new Graphics().roundRect(-8,-10,16,20,3).fill(color).stroke({color:'#3b3023',width:1.4}).moveTo(-5,-4).lineTo(5,4).stroke({color:'#fff1d2',width:2}).moveTo(0,-7).lineTo(6,-1).stroke({color:'#fff1d2',width:2}):marker(color);
      if(m.piece==="large")piece.scale.set(1.35);
      piece.position.set(tile.x*size+x,tile.y*size+y);
      this.overlay.addChild(piece);
      if(!this.reducedMotion&&this.initialized&&!this.previousMeeples.has(mk)){
        const px=tile.x*size+x,py=tile.y*size+y;
        const toast=new Graphics().circle(px,py,15.4).stroke({color:'#f8d78e',alpha:.8,width:1.8}).circle(px,py,18.1).stroke({color:'#fff6d5',alpha:.45,width:.65});
        this.effects.addChild(toast);this.highlights.push({graphic:toast,age:540});
      }
    }
    this.previousMeeples=currentMeeples;
    if(game.phase==='meeple'&&game.lastPlaced&&props.onFeatureSelect){
      const tile=game.board.find(t=>t.x===game.lastPlaced!.x&&t.y===game.lastPlaced!.y);
      if(tile)for(const f of TILE_DEFS[tile.tileId]?.features??[]){
        if(!game.meepleOptions.includes(f.id))continue;
        const [x,y]=rotatePoint(featureAnchor(f),tile.rotation);
        const ring=new Graphics().circle(0,0,10.8).fill({color:'#4a3c26',alpha:.8}).stroke({color:props.selectedFeature===f.id?'#ffde87':'#fcf2ce',width:2}).circle(0,0,4.2).fill('#f5d992');
        ring.position.set(tile.x*size+x,tile.y*size+y);this.overlay.addChild(ring);
      }
    }
    this.prevKeys=newKeys;
    if(!this.manual)this.fit(!this.initialized);
    else if(selected&&(!previous||key(previous)!==key(selected))){
      // Arrow navigation can select a square outside the user's zoomed view.
      const {scale,x,y}=this.camera;
      const cx=(selected.x+.5)*size*scale,cy=(selected.y+.5)*size*scale;
      const pad=size*scale*.5;
      if(x+cx<pad||x+cx>this.width-pad-52||y+cy<pad||y+cy>this.height-pad)
        this.target={scale,x:(this.width-52)/2-cx,y:this.height/2-cy};
    }
    this.initialized=true;this.invalidate();
  }
  fit(immediate=false){
    this.manual=false;
    const game=this.props.game;
    const points=game?[...game.board]:[];
    // Frame legal options as well as the board, but preserve comfortable zoom on a new match.
    const options:Position[]=game?.phase==='tile'?(this.props.hints!==false?game.legalPlacements.filter(p=>p.rotation===(this.props.rotation??0)):this.props.onSelect?frontier(game.board):[]):[];
    const all:Position[]=[...points,...options];if(!all.length)all.push({x:0,y:0});
    const minX=Math.min(...all.map(t=>t.x))*size,minY=Math.min(...all.map(t=>t.y))*size;
    const maxX=(Math.max(...all.map(t=>t.x))+1)*size,maxY=(Math.max(...all.map(t=>t.y))+1)*size;
    const pad=Math.min(34,Math.min(this.width,this.height)*.08);
    // The shared display can fill the room with the opening tiles. Keep the
    // familiar, modest controller framing on smaller/interactive screens.
    const hostWide=this.width>=750&&!this.props.onSelect&&!this.props.onFeatureSelect&&this.props.hints===false;
    const usableWidth=this.width-(this.props.view==='3d'?0:52);
    const factor=clamp(Math.min((usableWidth-pad*2)/(maxX-minX),(this.height-pad*2)/(maxY-minY)),.08,hostWide?2.45:1.45);
    this.target={scale:factor,x:usableWidth/2-(minX+maxX)*factor/2,y:this.height/2-(minY+maxY)*factor/2};
    if(immediate){this.camera={...this.target};this.applyCamera();}this.invalidate();
  }
  recenter(){this.fit();}
  zoom(factor:number,at:Position={x:this.width/2,y:this.height/2}){
    this.manual=true;
    const old=this.camera.scale,newScale=clamp(old*factor,.08,3.2);
    const ratio=newScale/old;
    this.camera={scale:newScale,x:at.x-(at.x-this.camera.x)*ratio,y:at.y-(at.y-this.camera.y)*ratio};
    this.target={...this.camera};this.applyCamera();this.invalidate();
  }
  pan(dx:number,dy:number){
    this.manual=true;this.camera.x+=dx;this.camera.y+=dy;this.target={...this.camera};this.applyCamera();this.invalidate();
  }
  local(e:PointerEvent|WheelEvent):Position{
    const b=this.app.canvas.getBoundingClientRect();return {x:(e.clientX-b.left)*this.width/b.width,y:(e.clientY-b.top)*this.height/b.height};
  }
  pointerDown=(e:PointerEvent)=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    const pos=this.local(e);this.pointers.set(e.pointerId,pos);
    try{this.app.canvas.setPointerCapture(e.pointerId);}catch{/* fallback to normal pointer events */}
    if(this.pointers.size===1){this.lastPointer=pos;this.startPointer=pos;this.moved=false;}
    else {this.moved=true;this.lastPointer=null;this.setPinch();}
  };
  setPinch(){
    const [a,b]=[...this.pointers.values()];if(!a||!b){this.lastPinch=0;this.lastPinchCenter=null;return;}
    this.lastPinch=Math.hypot(a.x-b.x,a.y-b.y);this.lastPinchCenter={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  }
  pointerMove=(e:PointerEvent)=>{
    if(!this.pointers.has(e.pointerId))return;const pos=this.local(e);this.pointers.set(e.pointerId,pos);
    if(this.pointers.size>=2){
      const [a,b]=[...this.pointers.values()];const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2},d=Math.hypot(a.x-b.x,a.y-b.y);
      if(this.lastPinch>2&&this.lastPinchCenter){this.zoom(d/this.lastPinch,this.lastPinchCenter);this.pan(center.x-this.lastPinchCenter.x,center.y-this.lastPinchCenter.y);}
      this.lastPinch=d;this.lastPinchCenter=center;this.moved=true;return;
    }
    if(this.startPointer&&Math.hypot(pos.x-this.startPointer.x,pos.y-this.startPointer.y)>5)this.moved=true;
    if(this.moved&&this.lastPointer)this.pan(pos.x-this.lastPointer.x,pos.y-this.lastPointer.y);
    this.lastPointer=pos;
  };
  pointerUp=(e:PointerEvent)=>{
    if(!this.pointers.has(e.pointerId))return;const click=!this.moved&&this.pointers.size===1;
    this.pointers.delete(e.pointerId);if(click)this.click(this.local(e));
    if(this.pointers.size===1){this.lastPointer=[...this.pointers.values()][0];this.startPointer=this.lastPointer;}
    else if(!this.pointers.size){this.lastPointer=null;this.startPointer=null;}
    this.setPinch();
  };
  pointerCancel=(e:PointerEvent)=>{
    if(!this.pointers.has(e.pointerId))return;this.pointers.delete(e.pointerId);this.moved=true;this.lastPointer=[...this.pointers.values()][0]??null;this.setPinch();
  };
  wheel=(e:WheelEvent)=>{e.preventDefault();this.zoom(Math.exp(-clamp(e.deltaY,-150,150)*.0025),this.local(e));};
  keyDown=(e:KeyboardEvent)=>{
    if(e.key==='+'||e.key==='='){this.zoom(1.25);}
    else if(e.key==='-'){this.zoom(.8);}
    else if(e.key==='Home'){this.recenter();}
    else if(e.key==='ArrowRight'){this.pan(-40,0);}
    else if(e.key==='ArrowLeft'){this.pan(40,0);}
    else if(e.key==='ArrowUp'){this.pan(0,40);}
    else if(e.key==='ArrowDown'){this.pan(0,-40);}
    else return;
    e.preventDefault();
  };
  click(at:Position){
    const p=this.latest(),game=p.game;if(!game)return;
    const wx=(at.x-this.camera.x)/this.camera.scale,wy=(at.y-this.camera.y)/this.camera.scale;
    const x=Math.floor(wx/size),y=Math.floor(wy/size);
    if(game.phase==='tile'&&p.onSelect&&game.legalPlacements.some(t=>t.x===x&&t.y===y&&t.rotation===(p.rotation??0)))p.onSelect(x,y);
    else if(game.phase==='meeple'&&game.lastPlaced&&p.onFeatureSelect){
      const tile=game.board.find(t=>t.x===game.lastPlaced!.x&&t.y===game.lastPlaced!.y);
      if(!tile)return;
      let nearest:string|null=null,best=Math.max(14,12/this.camera.scale);
      for(const f of TILE_DEFS[tile.tileId]?.features??[]){
        if(!game.meepleOptions.includes(f.id))continue;
        const [fx,fy]=rotatePoint(featureAnchor(f),tile.rotation),d=Math.hypot(wx-tile.x*size-fx,wy-tile.y*size-fy);
        if(d<best){nearest=f.id;best=d;}
      }
      if(nearest)p.onFeatureSelect(nearest);
    }
  }
}

export default function FlatBoard(props:BoardProps){
  const host=useRef<HTMLDivElement>(null),scene=useRef<BoardScene|null>(null),latest=useRef(props);
  latest.current=props;
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const el=host.current;if(!el)return;
    let cancelled=false;const app=new Application();
    const init=async()=>{
      try{
        await app.init({width:Math.max(1,el.clientWidth),height:Math.max(1,el.clientHeight),backgroundAlpha:0,autoStart:false,antialias:true,resolution:Math.min(devicePixelRatio||1,1.5),autoDensity:true,preference:['webgl','canvas'],powerPreference:'low-power'});
        if(cancelled){app.destroy({removeView:true},{children:true});return;}
        el.appendChild(app.canvas);const next=new BoardScene(app,el,()=>latest.current);scene.current=next;
        next.sync(latest.current);
      }catch(error){if(!cancelled){console.error('Board renderer could not initialize',error);setFailed(true);}}
    };
    void init();
    return()=>{cancelled=true;const current=scene.current;if(current?.app===app){current.destroy();scene.current=null;app.destroy({removeView:true},{children:true});}};
  },[]);
  useEffect(()=>scene.current?.sync(latest.current),[props.game,props.rotation,props.selected?.x,props.selected?.y,props.selectedFeature,props.colors,props.hints,!!props.onFeatureSelect,!!props.onSelect,props.scoreHighlight,props.scoreContext]);
  return <section className={`tk-board ${props.className??''}`}>
    <div className="tk-board__surface" data-testid="game-board" ref={host}/>
    <div className="tk-board__compass" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" strokeDasharray="1 3"/><path d="M32 6L36 26L56 32L36 36L32 58L28 36L8 32L28 28Z" fill="none" stroke="currentColor" strokeWidth="1.2"/><path d="M32 10V32L28 28Z M54 32H32L36 28Z M32 55V32L36 36Z M10 32H32L28 36Z" fill="currentColor"/><circle cx="32" cy="32" r="3" fill="currentColor"/></svg></div>
    {failed&&<div className="tk-board__fallback" role="status">Map unavailable / Карта недоступна</div>}
    <div className="tk-board__controls" aria-label="Board camera">
      <button type="button" onClick={()=>scene.current?.zoom(.8)} aria-label="Zoom out / Уменьшить">−</button>
      <button type="button" onClick={()=>scene.current?.recenter()} aria-label="Fit board / Показать всё">⌑</button>
      <button type="button" onClick={()=>scene.current?.zoom(1.25)} aria-label="Zoom in / Увеличить">+</button>
    </div>
  </section>;
}
