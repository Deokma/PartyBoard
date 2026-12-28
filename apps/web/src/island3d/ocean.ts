import * as T from 'three';
import {worldPoint,type Island} from '../../../../packages/games/island-traders/src';

/** Paint the whole coastline together so there are no wave seams between hexes. */
export function ocean(island:Island,low:boolean){
  const atlas=document.createElement('canvas');
  atlas.width=atlas.height=low?768:1536;
  const ctx=atlas.getContext('2d')!;
  const scale=atlas.width/20;
  ctx.translate(atlas.width/2,atlas.height/2);
  ctx.scale(scale,scale);
  const shore=new Path2D();
  for(const t of island.tiles){
    t.vertices.forEach((v,i)=>{
      const p=worldPoint(island.vertices[v]);
      if(i)shore.lineTo(p.x,p.y);else shore.moveTo(p.x,p.y);
    });
    shore.closePath();
  }
  ctx.fillStyle='#136e93';ctx.fillRect(-10,-10,20,20);
  ctx.lineJoin='round';
  for(let i=64;i>0;i--){
    ctx.strokeStyle='rgba(59,201,194,.037)';
    ctx.lineWidth=i*.091;
    ctx.stroke(shore);
  }
  for(const [width,color] of [[1.82,'#79e5c439'],[1.16,'#7ce4cb66'],[.76,'#b2ffe29c'],[.48,'#e1fff09a'],[.355,'#fffada'],[.287,'#f5d490'],[.137,'#c89459']] as const){
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(shore);
  }
  ctx.fillStyle='#ba854a';ctx.fill(shore);
  let seed=435;
  function next(){seed=(16807*seed)%2147483647;return seed/2147483647}
  ctx.lineCap='round';
  for(let i=0;i<1800;i++){
    const x=next()*18-9,z=next()*18-9;
    if(ctx.isPointInPath(shore,(x+10)*scale,(z+10)*scale))continue;
    ctx.lineWidth=.004+.016*next();
    ctx.strokeStyle=next()>.4?'#d1fff286':'#075c8124';
    const w=.08+.27*next();
    ctx.beginPath();ctx.moveTo(x,z);ctx.quadraticCurveTo(x+w*.4,z+.012,x+w,z-.049);ctx.stroke();
  }
  const map=new T.CanvasTexture(atlas);
  map.colorSpace=T.SRGBColorSpace;
  const mat=new T.ShaderMaterial({
    uniforms:{chart:{value:map},time:{value:0}},
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=position.xy*.05+.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D chart;
      uniform float time;
      varying vec2 coord;
      void main(){
        vec2 p=coord*20.;
        float t=time*.52;
        vec2 ripples=vec2(sin(9.*p.y+t)+sin(14.*p.x+12.*p.y-t),cos(8.*p.x-10.*p.y+t));
        vec3 col=texture2D(chart,coord+ripples*.00094).rgb;
        float flash=sin(7.*p.x+20.*p.y+t)*sin(p.x*9.-p.y*11.+t)*cos(p.y*8.-t);
        col+=vec3(.21,.32,.27)*smoothstep(.72,1.,flash);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const sea=new T.Mesh(new T.PlaneGeometry(42,42),mat);
  sea.rotation.x=-Math.PI/2;
  sea.position.y=-.268;
  return {sea,animate:(t:number)=>{mat.uniforms.time.value=t},dispose:()=>{
    map.dispose();mat.dispose();sea.geometry.dispose();
  }};
}
