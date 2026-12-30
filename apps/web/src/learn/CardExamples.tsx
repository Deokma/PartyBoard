import {CourtGlyph, DistrictArt} from '../court-art';
import './card-examples.css';

type Props = {step:number; solved:boolean; ru:boolean; pick:(index:number)=>void};
type Tile = [art:string, caption:string, value:string];
const paintings = import.meta.glob<string>('../art/*-paintings/{pan,elixir,knight,goblin,victory,treasure,broker,mason,kiln,grove,festival,watch}.webp',
  {eager:true,query:'?url',import:'default'});

function picture(id:string) {
  if(id==='palace'||id==='bakers') return <DistrictArt kind={id==='palace'?'civic':'market'} template={id}/>;
  if(id==='coins'||id==='blueprints') return <CourtGlyph name={id}/>;
  return <img alt="" src={paintings['../art/'+id+'.webp']}/>;
}

function scene({pick,solved,step}:Props, theme:string, left:Tile, right:Tile, line:string, answer?:number) {
  return <div key={step} className={'lesson-duo '+theme+(solved?' won':'')}>
    <div>{[left,right].map(([id,label,value],i)=>{
      const face=<><span>{picture(id)}<strong>{value}</strong></span>{label}</>;
      return answer===undefined ? <div key={i} className="lesson-tile">{face}</div> :
        <button key={i} type="button" className={'lesson-tile '+(i===answer?'chosen':'other')}
          disabled={solved} onClick={()=>pick(i)}>{face}</button>;
    })}</div>
    <output key={Number(solved)}>{solved?'✓ ':''}{line}</output>
  </div>;
}

export function LootExample(p:Props){
  const {step,solved:s,ru:r}=p;
  const drink:Tile=['loot-paintings/elixir',r?'Эликсир':'Elixir','+3'];
  const hero:Tile=['dungeon-paintings/knight',r?'Ваша сила':'Your power',step===2||s?'6':'3'];
  const goblin:Tile=['dungeon-paintings/goblin',r?'Гоблин':'Goblin','5'];
  if(!step) return scene(p,'ember',['loot-paintings/pan',r?'Сковорода':'Frying pan','+2'],drink,
    (r?'Сила ':'Power ')+(s?'1 + 2 = 3':'1'),0);
  if(step===1) return scene(p,'ember',hero,goblin,s?'3 + 3 = 6 > 5':'3 < 5');
  return s ? scene(p,'ember',['dungeon-paintings/victory',r?'Уровень':'Level','1 → 2'],
    ['loot-paintings/treasure',r?'Карты':'Cards','+2'],r?'Победа в бою':'Battle won') : scene(p,'ember',hero,goblin,'6 > 5');
}

export function CrownExample(p:Props){
  const {step,solved:s,ru:r}=p;
  const gold=r?'Монеты ':'Coins ';
  if(!step) return scene(p,'violet',['court-paintings/mason',r?'Зодчий':'Mason','№ 5'],
    ['court-paintings/broker',r?'Купец':'Broker','№ 4'], gold+(s?'2 + 2 = 4':'2'),1);
  if(step===1) return scene(p,'violet',['coins',r?'Монеты':'Coins','+2'],['blueprints',r?'Чертежи':'Blueprints','+2'],
    gold+(s?'4 + 2 = 6':'4'),0);
  return scene(p,'violet',['bakers',r?'Пекарский ряд':'Bakery row','1 ★'],['palace',r?'Лунная резиденция':'Moon residence','5 ★'],
    gold+(s?'6 − 5 = 1   ·   +5 ★':'6'),1);
}

export function HorizonExample(p:Props){
  const {step,solved:s,ru:r}=p;
  const gold=r?'Монеты ':'Coins ';
  const kiln:Tile=['horizon-paintings/kiln',r?'Каменная печь':'Stone kiln',step?(r?'Камень':'Stone'):'0'];
  if(!step) return scene(p,'lagoon',kiln,['horizon-paintings/grove',r?'Роща мастеров':'Craft grove','0'],
    s?(r?'Камень каждый ход':'Stone every turn'):gold+'4',0);
  if(step===1) return scene(p,'lagoon',kiln,['horizon-paintings/festival',r?'Сад праздников':'Festival gardens','3 ★'],
    gold+(s?'4 − 1 = 3   ·   +3 ★':'4'));
  return scene(p,'lagoon',['horizon-paintings/watch',r?'Морской дозор':'Sea watch',s?'×':(r?'Цена 1':'Cost 1')],
    ['coins',r?'Сброс':'Recycle','+3'],gold+(s?'3 + 3 = 6   ·   2 ★':'3'));
}

