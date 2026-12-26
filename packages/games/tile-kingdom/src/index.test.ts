import { describe, expect, it } from "vitest";
import {
  TILE_COUNTS,TILE_DEFS,applyGameAction,autoTurn,createGame,featureComponents,isLegalPlacement,
  legalPlacements,meepleOptions,publicGame,rotateAnchor,rotatedEdge,rotatePort,
  type GameState,type PlacedTile,type Meeple,
} from "./index";

const pt=(tileId:string,x:number,y:number,rotation=0):PlacedTile=>({tileId,x,y,rotation});
function fixture(board:PlacedTile[],meeples:Meeple[]=[]):GameState{
  return {
    ...createGame(["a","b","c"]),board,currentPlayer:"a",currentTile:null,phase:"meeple",
    deck:[],lastPlaced:board[board.length-1]!,meeples,scored:[],
    players:["a","b","c"].map(id=>({id,score:0,meeples:7-meeples.filter(m=>m.player===id).length})),
  };
}
const man=(player:string,x:number,y:number,featureId:string):Meeple=>({player,x,y,featureId});
const skip=(s:GameState)=>applyGameAction(s,s.currentPlayer,{type:"SKIP_MEEPLE"});
const end=(s:GameState)=>applyGameAction(s,s.currentPlayer,{type:"END_TURN"});

describe("tile definitions and placement",()=>{
  it("uses 72 tiles, including start, with all ports uniquely and correctly assigned",()=>{
    expect(Object.values(TILE_COUNTS).reduce((a,b)=>a+b,0)).toBe(72);
    expect(Object.keys(TILE_COUNTS).sort()).toEqual(Object.keys(TILE_DEFS).sort());
    for(const d of Object.values(TILE_DEFS)){
      expect(d.features.flatMap(f=>f.ports).sort((a,b)=>a-b)).toEqual(Array.from({length:12},(_,i)=>i));
      expect(new Set(d.features.map(f=>f.id)).size).toBe(d.features.length);
      for(const f of d.features) for(const p of f.ports){
        const edge=d.edges[Math.floor(p/3)];
        expect(f.kind).toBe(edge==="road"&&p%3!==1?"field":edge);
      }
    }
  });
  it("has clockwise rotation of ports, edges, and rendering anchors",()=>{
    expect(rotatePort(1,1)).toBe(4);
    expect(rotatePort(11,1)).toBe(2);
    expect(rotateAnchor([.25,.25],1)).toEqual([.75,.25]);
    expect(rotatedEdge("city-cap",1,1)).toBe("city");
  });
  it("requires adjacent matching edges and disallows occupied, diagonal, fractional and invalid rotation placements",()=>{
    const board=[pt("city-cap",0,0)];
    expect(isLegalPlacement(board,"city-cap",{x:0,y:-1,rotation:2})).toBe(true);
    expect(isLegalPlacement(board,"city-cap",{x:0,y:-1,rotation:0})).toBe(false);
    expect(isLegalPlacement(board,"city-cap",{x:0,y:0,rotation:2})).toBe(false);
    expect(isLegalPlacement(board,"city-cap",{x:1,y:1,rotation:2})).toBe(false);
    expect(isLegalPlacement(board,"city-cap",{x:0,y:-1,rotation:4})).toBe(false);
    expect(isLegalPlacement(board,"city-cap",{x:0,y:-1.1,rotation:2})).toBe(false);
  });
  it("rejects a move that matches only one of multiple neighbors",()=>{
    const board=[pt("city-cap",0,0),pt("city-cap",1,-1,3)];
    expect(isLegalPlacement(board,"city-cap",{x:0,y:-1,rotation:2})).toBe(false);
  });
  it("uses a 36-tile match in short mode",()=>{
    const s=createGame(["a","b"],{short:true});
    expect(s.deck.length+Number(!!s.currentTile)+s.board.length+s.discarded).toBe(36);
  });
});
describe("connected features and scoring",()=>{
  it("keeps disconnected city districts and crossroads road segments separate",()=>{
    expect(featureComponents([pt("city-twins",0,0)]).filter(c=>c.kind==="city")).toHaveLength(2);
    expect(featureComponents([pt("crossroads",0,0)]).filter(c=>c.kind==="road")).toHaveLength(4);
  });
  it("keeps distinct fields on opposite sides of joined roads",()=>{
    const fields=featureComponents([pt("straight",0,0),pt("straight",0,1)]).filter(c=>c.kind==="field");
    expect(fields).toHaveLength(2);
    expect(fields.map(c=>c.nodes.length)).toEqual([2,2]);
  });
  it("recognizes a loop and counts unique road tiles",()=>{
    const board=[pt("bend",0,0,1),pt("bend",1,0,2),pt("bend",1,1,3),pt("bend",0,1,0)];
    const roads=featureComponents(board).filter(c=>c.kind==="road");
    expect(roads).toHaveLength(1);
    expect(roads[0]).toMatchObject({complete:true,points:4});
    const result=skip(fixture(board,[man("a",0,0,"r")]));
    expect(result.players[0]).toMatchObject({score:4,meeples:7});
  });
  it("merges occupied features, awards tied majorities full points and returns meeples",()=>{
    const board=[pt("abbey-road",0,-1),pt("straight",0,0),pt("abbey-road",0,1,2)];
    const s=fixture(board,[man("a",0,-1,"r"),man("b",0,1,"r")]);
    const result=skip(s);
    expect(result.players.map(p=>[p.score,p.meeples])).toEqual([[3,7],[3,7],[0,7]]);
    expect(result.meeples).toHaveLength(0);
    expect(end(result).players.map(p=>p.score)).toEqual([3,3,0]);
  });
  it("counts city tiles and shields, including small cities",()=>{
    const board=[pt("city-cap",0,0),pt("city-cap-shield",0,-1,2)];
    const result=skip(fixture(board,[man("a",0,0,"c")]));
    expect(result.players[0]).toMatchObject({score:6,meeples:7});
  });
  it("does not award points to a minority but returns its meeple",()=>{
    const board=[pt("abbey-road",0,-1),pt("straight",0,0),pt("abbey-road",0,1,2)];
    const result=skip(fixture(board,[man("a",0,-1,"r"),man("b",0,0,"r"),man("b",0,1,"r")]));
    expect(result.players.map(p=>[p.score,p.meeples])).toEqual([[0,7],[3,7],[0,7]]);
  });
  it("scores a completed monastery only once and returns the meeple",()=>{
    const board=[pt("abbey",0,0)];
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++) if(x||y) board.push(pt("abbey",x,y));
    const s=skip(fixture(board,[man("a",0,0,"m")]));
    expect(s.players[0]).toMatchObject({score:9,meeples:7});
    expect(end(s).players[0]?.score).toBe(9);
  });
  it("scores incomplete cities and shields, roads and monasteries at the end",()=>{
    const board=[pt("city-cap-shield",0,0),pt("straight",1,0),pt("abbey",0,1)];
    const s=skip(fixture(board,[man("a",0,0,"c"),man("b",1,0,"r"),man("c",0,1,"m")]));
    expect(s.players.map(p=>p.score)).toEqual([0,0,0]);
    const final=end(s);
    expect(final.players.map(p=>p.score)).toEqual([2,1,3]);
    expect(final.meeples).toHaveLength(0);
    expect(final.phase).toBe("finished");
  });
  it("counts distinct complete cities on farms at final scoring, not during the turn",()=>{
    const board=[pt("city-twins",0,0),pt("city-cap",0,-1,2),pt("city-cap",0,1)];
    const s=skip(fixture(board,[man("a",0,0,"f")]));
    expect(s.players[0]?.score).toBe(0);
    expect(s.players[0]?.meeples).toBe(6);
    expect(end(s).players[0]).toMatchObject({score:6,meeples:7});
  });
  it("does not count the same completed adjacent city twice",()=>{
    // Neither field around the city-span is connected through its city boundaries.
    const board=[pt("city-span",0,0),pt("city-cap",0,-1,2),pt("city-cap",0,1)];
    const farm=featureComponents(board).find(c=>c.kind==="field"&&c.nodes.some(n=>n.tile.x===0&&n.tile.y===0))!;
    expect(farm.adjacentCityKeys).toHaveLength(1);
    expect(farm.points).toBe(3);
  });
  it("blocks occupation of an already claimed connected feature",()=>{
    const board=[pt("straight",0,0),pt("straight",0,1)];
    const s=fixture(board,[man("b",0,0,"r")]);
    expect(meepleOptions(s)).not.toContain("r");
    expect(()=>applyGameAction(s,"a",{type:"PLACE_MEEPLE",featureId:"r"})).toThrow("ILLEGAL_MEEPLE");
  });
  it("disallows farms in simplified optional rules",()=>{
    const s={...fixture([pt("abbey",0,0)]),simplified:true};
    expect(meepleOptions(s)).toEqual(["m"]);
  });
});
describe("authoritative game loop",()=>{
  it("rejects wrong turn, invalid phase, and preserves input and private state",()=>{
    const s=createGame(["a","b"]);
    const p=publicGame(s).legalPlacements[0]!;
    const original=JSON.stringify(s);
    expect(()=>applyGameAction(s,"b",{type:"PLACE_TILE",...p})).toThrow("NOT_YOUR_TURN");
    expect(()=>applyGameAction(s,"a",{type:"END_TURN"})).toThrow("WRONG_PHASE");
    const placed=applyGameAction(s,"a",{type:"PLACE_TILE",...p});
    expect(placed.phase).toBe("meeple");
    expect(JSON.stringify(s)).toBe(original);
    const client=publicGame(s);
    expect(client).not.toHaveProperty("deck");
    expect(client).not.toHaveProperty("scored");
    client.players[0]!.score=999;
    expect(s.players[0]!.score).toBe(0);
  });
  it("switches turn after score resolution",()=>{
    const s=createGame(["a","b"]);
    const next=autoTurn(s);
    expect(next.currentPlayer).toBe("b");
    expect(next.board).toHaveLength(2);
    expect(next.phase).toBe("tile");
  });
  it("validates number and uniqueness of players",()=>{
    expect(()=>createGame(["a"])).toThrow("INVALID_PLAYERS");
    expect(()=>createGame(["a","a"])).toThrow("INVALID_PLAYERS");
    expect(()=>createGame(["a","b","c","d","e","f"])).toThrow("INVALID_PLAYERS");
  });
  it("completes repeated randomized 72-tile matches, preserving supply, legality and score monotonicity",()=>{
    for(let game=0;game<12;game++){
      let s=createGame(["a","b","c","d","e"].slice(0,2+game%4));
      let actions=0;
      while(s.phase!=="finished"){
        const p=publicGame(s), prev=s, player=s.currentPlayer;
        if(p.phase==="tile"){
          const move=p.legalPlacements[(game*13+actions*17)%p.legalPlacements.length]!;
          expect(move).toBeDefined();
          expect(isLegalPlacement(s.board,s.currentTile!,move)).toBe(true);
          s=applyGameAction(s,player,{type:"PLACE_TILE",...move});
        } else if(p.phase==="meeple"){
          const choice=p.meepleOptions[(actions+game)%p.meepleOptions.length];
          s=choice && actions%4!==0
            ?applyGameAction(s,player,{type:"PLACE_MEEPLE",featureId:choice})
            :applyGameAction(s,player,{type:"SKIP_MEEPLE"});
        }else s=end(s);
        expect(s.board.length+s.deck.length+Number(!!s.currentTile)+s.discarded).toBe(72);
        for(const [i,p] of s.players.entries()){
          expect(p.meeples+s.meeples.filter(m=>m.player===p.id).length).toBe(7);
          expect(p.meeples).toBeGreaterThanOrEqual(0);
          expect(p.score).toBeGreaterThanOrEqual(prev.players[i]!.score);
        }
        expect(new Set(s.board.map(t=>t.x+","+t.y)).size).toBe(s.board.length);
        expect(++actions).toBeLessThan(220);
      }
      expect(s.players.every(p=>p.meeples===7)).toBe(true);
      expect(s.meeples).toHaveLength(0);
      expect(s.board.length+s.discarded).toBe(72);
      expect(s.players.some(p=>p.score>0)).toBe(true);
    }
  },15000);
  it("discards tiles with no legal placement and reaches finished state",()=>{
    let s=createGame(["a","b"]);
    expect(legalPlacements([pt("abbey",0,0)],"city-all")).toHaveLength(0);
    s={...fixture([pt("abbey",0,0)]),phase:"end",deck:["abbey","city-all"]};
    s=end(s);
    expect(s.discarded).toBe(1);
    expect(s.currentTile).toBe("abbey");
  });
});
