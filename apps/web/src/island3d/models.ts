import type {Island,PublicIsland} from '../../../../packages/games/island-traders/src';
import {center,worldPoint} from '../../../../packages/games/island-traders/src';
import {Parts,type Workshop} from './parts';

type Tile=Island['tiles'][number];
const tau=2*Math.PI;
const wood='#76452f',cream='#fff0c8',ink='#352f36',brick='#c9502e';
const turf={
  wood:['#609a50','#345d3a'],wool:['#b5cb54','#91a13b'],clay:['#e18a58','#a65237'],
  grain:['#efbf52','#c18432'],ore:['#91a6b0','#536c82'],lagoon:['#36bcbb','#248d98'],
} as const;

// Reconstruct the same scenery on every refresh, independent of the server RNG.
function randomFor(tile:Tile){
  let n=887+187*tile.q+37*tile.r;
  return ()=>{n=(n*16807)%2147483647;return n/2147483647};
}

function pine(p:Parts,sun:boolean){
  p.put('post',wood,0,.115,0,.069,.23,.069);
  const leaf=sun?['#487736','#79a73c','#a0c748']:['#15574b','#21734d','#449650'];
  for(let i=0;i<3;i++){
    const d=.43-.085*i;
    p.put('cone',leaf[i],0,.25+i*.145,0,d,.345,d,.3*i);
  }
}
function oak(p:Parts){
  p.box(wood,0,.115,0,.06,.23,.06);
  p.put('stone','#5a8e35',.045,.24,0,.32,.32,.34);
  p.put('stone','#a3c839',-.035,.33,0,.32,.33,.32);
}
function fence(p:Parts){
  for(const x of [-.22,0,.22])p.box('#98623e',x,.067,0,.038,.15,.043);
  for(const y of [.045,.107])p.box('#f4ca89',0,y,.025,.5,.027,.02);
}

function sheep(p:Parts){
  for(const x of [-.085,.085])for(const z of [-.054,.054])p.box(ink,x,.055,z,.034,.105,.034);
  p.put('round','#fff4d6',0,.154,0,.31,.225,.21);
  for(const x of [-.079,.022,.085])p.put('stone','#fffbe7',x,.19,.015,.17,.17,.207);
  p.put('stone',ink,.151,.172,0,.133,.16,.135,0,-.22);
  for(const z of [-1,1]){
    p.put('stone',ink,.125,.211,.085*z,.10,.045,.055);
    p.put('round',cream,.188,.19,.045*z,.022,.022,.022);
  }
}

function mountain(p:Parts,face:string){
  p.put('peak',face,0,.42,0,.92,.84,.83);
  p.put('peak','#fff8e6',0,.712,0,.306,.273,.279);
  p.put('peak','#c9dfdd',-.225,.225,.154,.302,.45,.26);
}

function kiln(p:Parts){
  p.put('post','#9d4228',0,.108,0,.37,.22,.37);
  p.put('stone','#dc6232',0,.185,0,.42,.29,.42);
  p.put('post','#9c3d2c',-.07,.355,-.03,.12,.32,.12);
  p.put('post','#f8964c',-.07,.51,-.03,.17,.048,.17);
  p.put('post',ink,-.07,.536,-.03,.094,.009,.094);
  p.put('round','#652d25',0,.072,.178,.166,.23,.043);
  p.put('round','#ffb438',0,.045,.194,.093,.132,.034);
}
function terracotta(p:Parts){
  for(let i=0;i<3;i++)for(let j=0;j<3-i;j++){
    const x=(j-(2-i)*.5)*.167;
    p.box((i+j)%2?'#a84428':'#c3552c',x,.052+.101*i,0,.157,.093,.207);
    p.box('#f3a268',x,.098+.101*i,0,.157,.012,.207);
  }
}

function windmill(p:Parts){
  p.put('bank',cream,0,.217,0,.31,.434,.31);
  p.put('cone',brick,0,.527,0,.409,.245,.409);
  p.put('post','#9a4e31',0,.428,0,.357,.048,.357);
  p.box(wood,0,.07,.155,.086,.14,.026);
  p.box(ink,-.098,.246,.112,.046,.078,.026,-.57);
}
function blades(shop:Workshop){
  const blade=new Parts();
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    const c=Math.cos(a),s=Math.sin(a);
    blade.box(wood,.179*c,.179*s,0,.36,.027,.027,0,a);
    blade.box('#fff4d2',.232*c-.047*s,.232*s+.047*c,-.007,.23,.083,.025,0,a);
  }
  blade.put('post',wood,0,0,0,.071,.04,.071);
  blade.put('round','#d68a2d',0,0,.02,.088,.088,.088);
  return blade.group(shop,false);
}

function corn(p:Parts,n:number){
  for(let i=0;i<6;i++){
    const row=p.at(-.225+.09*i,0,0);
    row.box('#b7741f',0,.044,0,.076,.085,.425);
    row.box(i%2?'#ffc735':'#ffe25a',0,.09,0,.078,.035,.43);
    for(let j=0;j<5;j++){
      row.box((i+n+j)%3?'#ffe87a':'#fff4a8',0,.132,.08*j-.16,.033,.056,.03,0,.2);
    }
  }
}

export function boat(p:Parts,accent:string){
  p.put('stone','#843d2b',0,.02,0,.77,.27,.325);
  p.put('stone','#e8a351',0,.1,0,.713,.145,.32);
  p.box('#7e442e',0,.38,0,.033,.64,.035);
  p.put('sail',cream,.169,.373,0,.274,.427,.035);
  p.put('sail','#fff9df',-.197,.37,0,.324,.365,.035,Math.PI);
  p.put('sail',accent,.114,.629,0,.218,.127,.027);
  p.box(accent,.163,.19,.021,.235,.039,.017);
  p.box(accent,-.185,.222,.021,.244,.045,.017);
  for(const side of [-1,1])p.box('#c3fff4',-.184,-.011,side*.206,.42,.027,.024,side*.24);
}


export function landscape(island:Island,shop:Workshop){
  const parts=new Parts();
  const rotors:ReturnType<typeof blades>[]=[];
  const hulls=new Parts();
  for(const tile of island.tiles){
    const c=center(tile),p=parts.at(c.x,0,c.y),rand=randomFor(tile);
    const [ground,shade]=turf[tile.terrain];
    const lagoon=tile.terrain==='lagoon';
    // Thick, chamfered pieces with narrow channels along the exact shared edges.
    p.put('hex','#ad6739',0,-.181,0,1.996,.26,1.996);
    p.put('hex','#f7c581',0,-.116,0,1.993,.101,1.993);
    p.put('hex',shade,0,-.067,0,1.982,.076,1.982);
    p.put('lip',ground,0,-.021,0,1.986,.042,1.986);
    const offset=(rand()-.5)*.136;
    for(let i=0;i<28;i++){
      const a=rand()*tau,r=.24+rand()*.546,x=r*Math.cos(a),z=r*Math.sin(a);
      if(Math.abs(x)<.31&&z>.1)continue;
      if(lagoon)p.box('#81f2dc',x,.006,z,.08+rand()*.115,.01,.021);
      else if(i%4)p.put('stone',i%3?shade:cream,x,.003,z,.025+.069*rand(),.012,.03,rand()*tau);
      else if(tile.terrain==='wood'||tile.terrain==='wool'){
        p.put('cone','#618e34',x,.042,z,.046,.09,.049);
        p.put('stone',i%3?'#ffe381':'#fffad3',x,.097,z,.05,.05,.05);
      }else p.put('stone',shade,x,.025,z,.09,.08,.09);
    }
    switch(tile.terrain){
      case 'wood':
        for(const [x,z,size] of [[-.45,-.295,.73],[-.15,-.43,1.05],[.21,-.37,.92],[.522,-.028,.76],[-.157,-.012,.875],[.19,.079,.72],[-.501,.172,.56]]){
          pine(p.at(x+offset,0,z,rand(),size*(.9+.22*rand())),rand()>.54);
        }
        break;
      case 'wool':
        oak(p.at(-.463,0,-.205,0,1.1));
        fence(p.at(.07,0,-.55,-.26));
        sheep(p.at(-.233,0,.097,-.52+offset,1.14));
        sheep(p.at(.124,0,-.192,-2.1+offset,1.27));
        sheep(p.at(.426,0,.137,-.75,.8));
        break;
      case 'ore':
        mountain(p.at(-.04,0,-.236,offset,1.025),'#5a718d');
        mountain(p.at(-.423,0,.081,.27,.68),'#72869d');
        mountain(p.at(.349,0,.03,.45,.72),'#536887');
        for(let i=0;i<4;i++)p.put('stone','#66cccf',.422+.05*i,.066,.329-.076*i,.108,.16+rand()*.115,.125,0,-.34);
        break;
      case 'clay':
        kiln(p.at(.27,0,-.232,-.38+offset,1.16));
        terracotta(p.at(-.276,0,-.255,-.38,1.18));
        terracotta(p.at(-.388,0,.141,.32,.71));
        terracotta(p.at(.354,0,.212,.48,.68));
        break;
      case 'grain':{
        corn(p.at(-.35,0,-.053,-.32+offset),1);
        corn(p.at(.316,0,.004,.355+offset),2);
        fence(p.at(-.51,0,.241,.15,.8));
        windmill(p.at(.043,0,-.285));
        const mill=blades(shop);
        mill.position.set(c.x+.043,.421,c.y-.085);
        mill.rotation.z=rand()*tau;
        rotors.push(mill);
        break;
      }
      case 'lagoon':
        boat(hulls.at(c.x,0,c.y,.16,1.22),'#de5436');
        for(let i=0;i<5;i++)p.box('#b47845',-.596,.055,-.28+.137*i,.316,.115,.116);
        break;
    }
  }
  for(const [x,z,size,yaw] of [[-4.91,2.1,1.23,.15],[4.98,-1.62,1.18,2.8],[5.12,1.66,.84,.42]]){
    boat(hulls.at(x,-.238,z,yaw,size),x<0?'#d44536':'#287f93');
  }
  return {terrain:parts.group(shop),rotors,ships:hulls.group(shop)};
}

export function settlement(p:Parts,color:string,town:boolean){
  p.put('post','#462b2a',0,.034,0,.54,.068,.54);
  p.put('post','#fff3c9',0,.072,0,.51,.035,.51);
  p.put('post',color,0,.101,0,.484,.057,.484);
  const house=p.at(town?.04:0,.12,0,-.3,town?.91:1);
  house.box('#fff2d6',0,.111,0,.305,.217,.289);
  house.put('gable',color,0,.306,0,.421,.211,.366);
  house.put('gable',cream,0,.269,.148,.294,.158,.044);
  house.box(ink,.046,.081,.151,.078,.152,.025);
  house.box('#4c5560',-.093,.138,.152,.057,.074,.022);
  house.box(color,-.158,.183,0,.022,.042,.293);
  for(const z of [-.067,.067])house.box(wood,.155,.114,z,.016,.083,.061);
  if(town){
    p.put('post',cream,-.146,.328,-.036,.19,.45,.19);
    p.put('cone',color,-.146,.661,-.036,.292,.273,.292);
    p.box(ink,-.146,.47,.057,.045,.089,.017);
    p.box(wood,-.146,.81,-.036,.024,.195,.024);
    p.box(color,-.068,.875,-.036,.163,.084,.027);
  }
}

export function pieces(game:PublicIsland,colors:Record<string,string>,shop:Workshop,include:(id:string)=>boolean){
  const parts=new Parts();
  const point=(key:string)=>worldPoint(game.island.vertices[key]);
  for(const [id,player] of Object.entries(game.roads)){
    if(!include(id))continue;
    const edge=game.island.edges[id],a=point(edge.a),b=point(edge.b);
    const road=parts.at((a.x+b.x)/2,0,(a.y+b.y)/2,-Math.atan2(b.y-a.y,b.x-a.x));
    road.box('#4f392e',0,.047,0,1,.092,.183);
    road.box(cream,0,.084,0,.986,.051,.172);
    road.box(colors[player]??ink,0,.134,0,.972,.091,.143);
    for(const x of [-.356,.356])road.box('#ffdda3',x,.18,0,.026,.008,.141);
  }
  for(const [id,b] of Object.entries(game.buildings)){
    if(!include(id))continue;
    const v=point(id);
    settlement(parts.at(v.x,.054,v.y),colors[b.owner]??ink,b.kind==='town');
  }
  return parts.group(shop);
}

export function raincloud(shop:Workshop){
  const storm=new Parts();
  for(const [x,y,size] of [[-.226,0,.31],[.218,.014,.351],[.017,.1,.414],[-.021,-.021,.39]]){
    storm.put('round','#3c4964',x,y,0,size,size*.84,size);
  }
  storm.box('#ffe154',.015,-.118,.194,.079,.229,.05,0,-.53);
  storm.box('#ffc63a',.038,-.271,.194,.065,.222,.044,0,-.52);
  storm.box('#ffdd45',.03,-.182,.194,.167,.056,.055);
  return storm.group(shop,false);
}
