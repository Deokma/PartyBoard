import { describe, expect, it } from "vitest";
import {
  TILE_COUNTS,TILE_DEFS,EXPANSION_COUNTS,GOODS,goodsStandings,tileDeckCounts,pieceOptions,applyGameAction,autoTurn,createGame,featureComponents,isLegalPlacement,
  legalPlacements,meepleOptions,publicGame,rotateAnchor,rotatedEdge,rotatePort,
  type GameState,type PlacedTile,type Meeple,
} from "./index";

const pt=(tileId:string,x:number,y:number,rotation=0):PlacedTile=>({tileId,x,y,rotation});
function fixture(board:PlacedTile[],meeples:Meeple[]=[]):GameState{
  return {
    ...createGame(["a","b","c"]),board,currentPlayer:"a",currentTile:null,phase:"meeple",
    deck:["abbey"],lastPlaced:board[board.length-1]!,meeples,scored:[],
    players:["a","b","c"].map(id=>({id,score:0,meeples:7-meeples.filter(m=>m.player===id).length})),
  };
}
const man=(player:string,x:number,y:number,featureId:string):Meeple=>({player,x,y,featureId});
const skip=(s:GameState)=>applyGameAction(s,s.currentPlayer,{type:"SKIP_MEEPLE"});
const end=(s:GameState)=>applyGameAction(s,s.currentPlayer,{type:"END_TURN"});

describe("tile definitions and placement",()=>{
  it("uses 72 tiles, including start, with all ports uniquely and correctly assigned",()=>{
    expect(Object.values(TILE_COUNTS).reduce((a,b)=>a+b,0)).toBe(72);
    expect(Object.keys({...TILE_COUNTS,...EXPANSION_COUNTS.inns,...EXPANSION_COUNTS.traders}).sort()).toEqual(Object.keys(TILE_DEFS).sort());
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
    expect(result.currentPlayer).toBe("b");
    expect(result.phase).toBe("tile");
    expect(()=>end(result)).toThrow("WRONG_PHASE");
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
    expect(s.currentPlayer).toBe("b");
    expect(s.phase).toBe("tile");
    expect(()=>end(s)).toThrow("WRONG_PHASE");
  });
  it("scores incomplete cities and shields, roads and monasteries at the end",()=>{
    const board=[pt("city-cap-shield",0,0),pt("straight",1,0),pt("abbey",0,1)];
    const s={...fixture(board,[man("a",0,0,"c"),man("b",1,0,"r"),man("c",0,1,"m")]),deck:[]};
    expect(s.players.map(p=>p.score)).toEqual([0,0,0]);
    const final=skip(s);
    expect(final.players.map(p=>p.score)).toEqual([2,1,3]);
    expect(final.meeples).toHaveLength(0);
    expect(final.phase).toBe("finished");
  });
  it("counts distinct complete cities on farms at final scoring, not during the turn",()=>{
    const board=[pt("city-twins",0,0),pt("city-cap",0,-1,2),pt("city-cap",0,1)];
    const s=skip(fixture(board,[man("a",0,0,"f")]));
    expect(s.players[0]?.score).toBe(0);
    expect(s.players[0]?.meeples).toBe(6);
    expect(skip({...fixture(board,[man("a",0,0,"f")]),deck:[]}).players[0]).toMatchObject({score:6,meeples:7});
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
describe("authoritative score ledger",()=>{
  it("records tied road majorities and exact feature positions without mutating input",()=>{
    const board=[pt("abbey-road",0,-1),pt("straight",0,0),pt("abbey-road",0,1,2)];
    const original=fixture(board,[man("a",0,-1,"r"),man("b",0,1,"r")]);
    const result=skip(original),view=publicGame(result);
    expect(original.scoreLedger).toEqual([]);
    expect(view.scoreSummary).toBeUndefined();
    expect(view.scoreLedger).toHaveLength(1);
    expect(view.scoreLedger![0]).toMatchObject({
      sequence:1,turn:2,timing:"during",reason:"completed-feature",kind:"road",complete:true,
      units:3,shields:0,adjacentCompletedCities:0,pointsPerUnit:1,featurePoints:3,
      awards:[{player:"a",meeples:1,majority:true,points:3},{player:"b",meeples:1,majority:true,points:3}],
    });
    expect(view.scoreLedger![0]!.nodes).toEqual(expect.arrayContaining([{x:0,y:-1,featureId:"r"},{x:0,y:0,featureId:"r"},{x:0,y:1,featureId:"r"}]));
    view.scoreLedger![0]!.awards[0]!.points=99;view.scoreLedger![0]!.nodes[0]!.x=99;
    expect(result.scoreLedger![0]!.awards[0]!.points).toBe(3);
    expect(result.scoreLedger![0]!.nodes.every(n=>n.x===0)).toBe(true);
  });
  it("records majority and minority awards, including zero point claimants",()=>{
    const board=[pt("abbey-road",0,-1),pt("straight",0,0),pt("abbey-road",0,1,2)];
    const result=skip({...fixture(board,[man("a",0,-1,"r"),man("b",0,0,"r"),man("b",0,1,"r")]),deck:[]});
    const ledger=result.scoreLedger!;
    expect(ledger[0]?.awards).toEqual([{player:"a",meeples:1,majority:false,points:0},{player:"b",meeples:2,majority:true,points:3}]);
    expect(publicGame(result).scoreSummary).toEqual([
      {player:"a",total:0,recorded:0,untracked:0,during:0,final:0,byKind:{road:0,city:0,monastery:0,field:0}},
      {player:"b",total:3,recorded:3,untracked:0,during:3,final:0,byKind:{road:3,city:0,monastery:0,field:0}},
      {player:"c",total:0,recorded:0,untracked:0,during:0,final:0,byKind:{road:0,city:0,monastery:0,field:0}},
    ]);
  });
  it("records city shields and completed monastery neighborhood during normal scoring",()=>{
    const cityBoard=[pt("city-cap",0,0),pt("city-cap-shield",0,-1,2)];
    const city=skip(fixture(cityBoard,[man("a",0,0,"c")])).scoreLedger![0]!;
    expect(city).toMatchObject({kind:"city",timing:"during",complete:true,units:2,shields:1,pointsPerUnit:2,featurePoints:6});
    const abbeyBoard=[pt("abbey",0,0)];
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)if(x||y)abbeyBoard.push(pt("abbey",x,y));
    const abbey=skip(fixture(abbeyBoard,[man("a",0,0,"m")])).scoreLedger![0]!;
    expect(abbey).toMatchObject({kind:"monastery",timing:"during",complete:true,units:9,pointsPerUnit:1,featurePoints:9,nodes:[{x:0,y:0,featureId:"m"}]});
    expect(abbey.contextTiles).toHaveLength(9);
  });
  it("records exact incomplete end-of-match formulas and monastery context",()=>{
    const board=[pt("city-cap-shield",0,0),pt("straight",1,0),pt("abbey",0,1)];
    const result=skip({...fixture(board,[man("a",0,0,"c"),man("b",1,0,"r"),man("c",0,1,"m")]),deck:[]});
    const ledger=result.scoreLedger!;
    expect(ledger.map(e=>e.sequence)).toEqual([1,2,3]);
    expect(ledger.every(e=>e.timing==="final"&&e.reason==="final-feature"&&!e.complete)).toBe(true);
    expect(ledger.find(e=>e.kind==="city")).toMatchObject({units:1,shields:1,pointsPerUnit:1,featurePoints:2});
    expect(ledger.find(e=>e.kind==="road")).toMatchObject({units:1,pointsPerUnit:1,featurePoints:1});
    expect(ledger.find(e=>e.kind==="monastery")).toMatchObject({units:3,pointsPerUnit:1,featurePoints:3,contextTiles:expect.arrayContaining([{x:0,y:0},{x:1,y:0},{x:0,y:1}])});
    expect(publicGame(result).scoreSummary?.map(s=>[s.total,s.recorded,s.untracked,s.during,s.final])).toEqual([[2,2,0,0,2],[1,1,0,0,1],[3,3,0,0,3]]);
  });
  it("records distinct completed adjacent cities and a zero-point farm",()=>{
    const board=[pt("city-twins",0,0),pt("city-cap",0,-1,2),pt("city-cap",0,1)];
    const result=skip({...fixture(board,[man("a",0,0,"f")]),deck:[]});
    expect(result.scoreLedger).toHaveLength(1);
    expect(result.scoreLedger![0]).toMatchObject({kind:"field",timing:"final",reason:"final-farm",complete:false,units:2,adjacentCompletedCities:2,pointsPerUnit:3,featurePoints:6,awards:[{player:"a",meeples:1,majority:true,points:6}]});
    expect(result.scoreLedger![0]!.contextTiles).toHaveLength(3);
    const emptyFarm=skip({...fixture([pt("abbey",0,0)],[man("a",0,0,"f")]),deck:[]});
    expect(emptyFarm.scoreLedger).toHaveLength(1);
    expect(emptyFarm.scoreLedger![0]).toMatchObject({kind:"field",units:0,featurePoints:0,awards:[{player:"a",meeples:1,majority:true,points:0}]});
  });
  it("discloses prior untracked points in loaded pre-ledger games",()=>{
    const original={...fixture([pt("straight",0,0)],[man("a",0,0,"r")]),deck:[],scoreLedger:undefined};
    original.players[0]!.score=11;
    const final=skip(original);
    expect(publicGame(final).scoreSummary?.[0]).toMatchObject({player:"a",total:12,recorded:1,untracked:11,during:0,final:1});
    expect(final.scoreLedger).toHaveLength(1);
    expect(publicGame(autoTurn(final)).scoreLedger).toEqual(publicGame(final).scoreLedger);
    expect(()=>applyGameAction(final,final.currentPlayer,{type:"END_TURN"})).toThrow("GAME_FINISHED");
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
  it("finishes a legal meeple placement atomically and preserves last tile highlight",()=>{
    const s={...fixture([pt("city-cap",0,0),pt("city-cap",0,-1,2)]),phase:"meeple" as const};
    const next=applyGameAction(s,"a",{type:"PLACE_MEEPLE",featureId:"c"});
    expect(next.phase).toBe("tile");
    expect(next.currentPlayer).toBe("b");
    expect(next.players[0]).toMatchObject({score:4,meeples:7});
    expect(next.lastPlaced).toMatchObject({x:0,y:-1});
    expect(next.currentTile).toBe("abbey");
    expect(meepleOptions(next)).toEqual([]);
    expect(()=>applyGameAction(next,"a",{type:"END_TURN"})).toThrow("NOT_YOUR_TURN");
  });
  it("automatically passes turn when no reserve meeples remain",()=>{
    const s={...createGame(["a","b","c"]),currentTile:"abbey",deck:["abbey","abbey"]};
    s.players[0]!.meeples=0;
    const move=legalPlacements(s.board,"abbey")[0]!;
    const next=applyGameAction(s,"a",{type:"PLACE_TILE",...move});
    expect(next.currentPlayer).toBe("b");
    expect(next.phase).toBe("tile");
    expect(next.lastPlaced).toEqual({x:move.x,y:move.y});
    expect(next.board).toHaveLength(2);
    expect(next.deck).toEqual(["abbey"]);
    expect(autoTurn(s).currentPlayer).toBe("b");
    expect(autoTurn(s).board).toHaveLength(2);
  });
  it("automatically passes when the only claimable feature is occupied",()=>{
    const s={...fixture([pt("straight",0,0)],[man("b",0,0,"r")]),phase:"tile" as const,currentTile:"straight",simplified:true};
    const next=applyGameAction(s,"a",{type:"PLACE_TILE",x:0,y:1,rotation:0});
    expect(next.phase).toBe("tile");
    expect(next.currentPlayer).toBe("b");
    expect(next.players[0]?.meeples).toBe(7);
    expect(next.meeples).toEqual(s.meeples);
  });
  it("ends the match automatically after the last tile when meeple choice is impossible",()=>{
    const s={...createGame(["a","b"]),currentTile:"abbey",deck:[]};
    s.players[0]!.meeples=0;
    const move=legalPlacements(s.board,"abbey")[0]!;
    const next=applyGameAction(s,"a",{type:"PLACE_TILE",...move});
    expect(next.phase).toBe("finished");
    expect(next.board).toHaveLength(2);
    expect(next.currentTile).toBeNull();
    expect(autoTurn(s).phase).toBe("finished");
  });
  it("completes legacy end phases once without overlapping the next player's move",()=>{
    const legacy={...fixture([pt("abbey",0,0)]),phase:"end" as const};
    const next=autoTurn(legacy);
    expect(next.currentPlayer).toBe("b");
    expect(next.phase).toBe("tile");
    expect(next.board).toHaveLength(1);
    expect(()=>applyGameAction(next,"a",{type:"END_TURN"})).toThrow("NOT_YOUR_TURN");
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
    expect(()=>createGame(["a","b","c","d","e","f","g","h","i"])).toThrow("INVALID_PLAYERS");
  });
  it("completes repeated randomized 72-tile matches, preserving supply, legality and score monotonicity",()=>{
    for(let game=0;game<12;game++){
      let s=createGame(["a","b","c","d","e","f","g","h"].slice(0,2+game%7));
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
        }else throw new Error("Unexpected legacy end phase");
        expect(s.board.length+s.deck.length+Number(!!s.currentTile)+s.discarded).toBe(72);
        for(const [i,p] of s.players.entries()){
          expect(p.meeples+s.meeples.filter(m=>m.player===p.id).length).toBe(7);
          expect(p.meeples).toBeGreaterThanOrEqual(0);
          expect(p.score).toBeGreaterThanOrEqual(prev.players[i]!.score);
        }
        expect(new Set(s.board.map(t=>t.x+","+t.y)).size).toBe(s.board.length);
        expect(++actions).toBeLessThan(144);
      }
      expect(s.players.every(p=>p.meeples===7)).toBe(true);
      expect(s.meeples).toHaveLength(0);
      expect(s.board.length+s.discarded).toBe(72);
      expect(s.players.some(p=>p.score>0)).toBe(true);
      const ledger=s.scoreLedger!;
      expect(ledger.map(e=>e.sequence)).toEqual(ledger.map((_,i)=>i+1));
      expect(ledger.every((e,i)=>e.turn>=0&&e.turn<72&&(!i||e.turn>=ledger[i-1]!.turn))).toBe(true);
      expect(new Set(ledger.map(e=>e.featureKey)).size).toBe(ledger.length);
      expect(ledger.every(e=>e.featurePoints===(e.units+e.shields)*e.pointsPerUnit)).toBe(true);
      for(const summary of publicGame(s).scoreSummary!){
        expect(summary.recorded).toBe(summary.total);
        expect(summary.untracked).toBe(0);
        expect(Object.values(summary.byKind).reduce((a,b)=>a+b,0)).toBe(summary.total);
        expect(summary.during+summary.final).toBe(summary.total);
      }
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


describe("optional classic expansions",()=>{
  it("adds only selected tiles, initializes inventories and keeps base games unchanged",()=>{
    for(const [inns,traders,total] of [[false,false,72],[true,false,90],[false,true,96],[true,true,114]] as const){
      const game=createGame(["a","b"],{inns,traders});
      expect(game.deck.length+game.board.length+Number(!!game.currentTile)).toBe(total);
      expect(!!game.players[0]!.large).toBe(inns);
      expect(!!game.players[0]!.builder).toBe(traders);
      expect(!!game.players[0]!.pig).toBe(traders);
      expect(game.deck.every(id=>!id.startsWith("inns-")||inns)).toBe(true);
      expect(game.deck.every(id=>!id.startsWith("traders-")||traders)).toBe(true);
    }
    const game=createGame(["a","b"],{short:true,inns:true,traders:true});
    expect(game.deck.length+game.board.length+Number(!!game.currentTile)).toBe(36);
  });
  it("keeps short games equally short, preserves each base class and all enabled special mechanics",()=>{
    for(let n=2;n<=8;n++)for(const [inns,traders] of [[false,false],[true,false],[false,true],[true,true]]){
      const options={short:true,inns,traders},plan=tileDeckCounts(n,options);
      const game=createGame(Array.from({length:n},(_,i)=>"p"+i),options);
      const cards=[...game.deck,game.currentTile!];
      expect(cards).toHaveLength(n>5?Math.ceil(35/n)*n:35);
      expect(plan.total).toBe(cards.length);
      expect(cards.filter(id=>id.startsWith("inns-"))).toHaveLength(plan.inns);
      expect(cards.filter(id=>id.startsWith("traders-"))).toHaveLength(plan.traders);
      const base=cards.filter(id=>!id.startsWith("inns-")&&!id.startsWith("traders-"));
      expect(base).toHaveLength(plan.base);
      expect(new Set(base)).toEqual(new Set(Object.keys(TILE_COUNTS).filter(id=>id!=="start")));
      for(const id of new Set(cards))expect(cards.filter(x=>x===id).length).toBeLessThanOrEqual(({...TILE_COUNTS,...EXPANSION_COUNTS.inns,...EXPANSION_COUNTS.traders})[id]!);
      const features=cards.flatMap(id=>TILE_DEFS[id]!.features);
      expect(features.some(f=>f.inn)).toBe(inns);
      expect(features.some(f=>f.cathedral)).toBe(inns);
      for(const good of GOODS)expect(features.some(f=>f.goods?.includes(good))).toBe(traders);
    }
  });
  it("doubles completed inn roads and triples cathedral cities; incomplete bonuses score zero",()=>{
    const road=[pt("abbey-road",0,-1),pt("inns-straight-inn",0,0),pt("abbey-road",0,1,2)];
    const rs=skip(fixture(road,[man("a",0,0,"r")]));
    expect(rs.players[0]!.score).toBe(6);
    expect(rs.scoreLedger![0]!.pointsPerUnit).toBe(2);
    const city=[pt("inns-cathedral-three",0,0),pt("city-cap",0,-1,2),pt("city-cap",1,0,3),pt("city-cap",-1,0,1)];
    const cs=skip(fixture(city,[man("a",0,0,"c")]));
    expect(cs.players[0]!.score).toBe(12);
    expect(cs.scoreLedger![0]!.pointsPerUnit).toBe(3);
    for(const [id,f] of [["inns-straight-inn","r"],["inns-cathedral-three","c"]]){
      const done=skip({...fixture([pt(id!,0,0)],[man("a",0,0,f!)]),deck:[]});
      expect(done.players[0]!.score).toBe(0);
      expect(done.scoreLedger![0]!.pointsPerUnit).toBe(0);
    }
  });
  it("large meeples count double but are returned separately from the seven regulars",()=>{
    const board=[pt("abbey-road",0,-1),pt("straight",0,0),pt("abbey-road",0,1,2)];
    const s=fixture(board,[{...man("a",0,-1,"r"),piece:"large"},man("b",0,1,"r")]);
    s.expansions={inns:true};s.players[0]!.meeples=7;s.players[0]!.large=false;
    const done=skip(s);
    expect(done.players[0]).toMatchObject({score:3,meeples:7,large:true});
    expect(done.players[1]).toMatchObject({score:0,meeples:7});
    expect(done.scoreLedger![0]!.awards[0]).toMatchObject({meeples:2,majority:true});
    const free=fixture([pt("abbey",0,0)]);free.expansions={inns:true};free.players[0]!.large=true;free.players[0]!.meeples=0;
    expect(pieceOptions(free)).toMatchObject({large:["f","m"]});
    const placed=applyGameAction(free,"a",{type:"PLACE_MEEPLE",featureId:"f",piece:"large"});
    expect(placed.players[0]!.large).toBe(false);
    expect(placed.players[0]!.meeples).toBe(0);
    expect(()=>applyGameAction(fixture([pt("abbey",0,0)]),"a",{type:"PLACE_MEEPLE",featureId:"m",piece:"large"})).toThrow("ILLEGAL_MEEPLE");
  });
  it("derives per-good standings with positive ties, losing quantities, and empty categories",()=>{
    const rows=goodsStandings([{id:"a",goods:{wine:2,grain:0,cloth:1}},{id:"b",goods:{wine:2,grain:0,cloth:3}},{id:"c"}]);
    expect(rows[0]).toMatchObject({good:"wine",maximum:2,leaders:["a","b"],awards:[{player:"a",quantity:2,points:10},{player:"b",quantity:2,points:10},{player:"c",quantity:0,points:0}]});
    expect(rows[1]).toMatchObject({good:"grain",maximum:0,leaders:[],awards:[{points:0},{points:0},{points:0}]});
    expect(rows[2]).toMatchObject({good:"cloth",maximum:3,leaders:["b"],awards:[{points:0},{points:10},{points:0}]});
  });
  it("awards goods to the closing player even without ownership, and final tie bonuses once",()=>{
    const board=[pt("traders-wine-city-cap",0,0),pt("city-cap",0,-1,2)];
    const s=fixture(board,[man("b",0,0,"c")]);s.expansions={traders:true};
    s.players.forEach(p=>p.goods={wine:0,grain:0,cloth:0});
    s.players[2]!.goods!.wine=1;
    const closed=skip(s);
    expect(closed.players[0]!.goods!.wine).toBe(1);
    expect(closed.players[1]!.score).toBe(4);
    expect(s.players[0]!.goods!.wine).toBe(0);
    const next=skip({...closed,phase:"meeple",deck:[]});
    expect(next.players.map(p=>p.score)).toEqual([10,4,10]);
    expect(next.players.map(p=>p.tradeBonus??0)).toEqual([10,0,10]);
    expect(publicGame(next).scoreSummary?.map(p=>p.untracked)).toEqual([0,0,0]);
    expect(autoTurn(next).players).toEqual(next.players);
    const unclaimed=fixture(board);unclaimed.expansions={traders:true};unclaimed.deck=[];
    expect(skip(unclaimed).players[0]!.score).toBe(10);
  });
  it("builder can join only one's own feature and grants at most one extra turn",()=>{
    const board=[pt("abbey-road",0,-1),pt("straight",0,0)];
    const s=fixture(board,[man("a",0,-1,"r")]);s.expansions={traders:true};s.players[0]!.builder=true;
    expect(pieceOptions(s).builder).toEqual(["r"]);
    expect(pieceOptions(s).normal).not.toContain("r");
    const placed=applyGameAction(s,"a",{type:"PLACE_MEEPLE",featureId:"r",piece:"builder"});
    expect(placed.currentPlayer).toBe("b");
    expect(placed.players[0]!.builder).toBe(false);
    expect(placed.meeples.some(m=>m.piece==="builder")).toBe(true);
    const a={...placed,currentPlayer:"a",currentTile:"straight",phase:"tile" as const,deck:["abbey","straight"]};
    const extended=applyGameAction(a,"a",{type:"PLACE_TILE",x:0,y:1,rotation:0});
    expect(extended.builderTriggered).toBe(true);
    const bonus=skip(extended);
    expect(bonus).toMatchObject({currentPlayer:"a",extraTurn:true,phase:"tile",currentTile:"straight"});
    const again=applyGameAction(bonus,"a",{type:"PLACE_TILE",x:0,y:2,rotation:0});
    expect(skip(again)).toMatchObject({currentPlayer:"b",extraTurn:false});
    const rival={...s,currentPlayer:"b",players:s.players.map(p=>({...p,builder:true}))};
    expect(pieceOptions(rival).builder).toBeUndefined();
  });
  it("automatically draws an identical tile on a builder turn with no meeple options",()=>{
    const s=fixture([pt("abbey-road",0,-1),pt("straight",0,0)],[man("a",0,-1,"r"),{...man("a",0,0,"r"),piece:"builder"}]);
    s.expansions={traders:true};s.simplified=true;s.players[0]!.builder=false;s.players[0]!.meeples=6;
    const before={...s,currentPlayer:"a",phase:"tile" as const,currentTile:"straight",deck:["abbey","straight"]};
    const after=applyGameAction(before,"a",{type:"PLACE_TILE",x:0,y:1,rotation:0});
    expect(after).toMatchObject({currentPlayer:"a",phase:"tile",currentTile:"straight",extraTurn:true});
    expect(after.board.length).toBe(before.board.length+1);
  });
  it("returns builder on completion without adding claiming influence",()=>{
    const s=fixture([pt("abbey-road",0,-1),pt("straight",0,0),pt("abbey-road",0,1,2)],
        [man("a",0,-1,"r"),{...man("a",0,0,"r"),piece:"builder"},man("b",0,1,"r")]);
    s.expansions={traders:true};s.players[0]!.meeples=6;s.players[0]!.builder=false;
    const r=skip(s);
    expect(r.players[0]).toMatchObject({score:3,meeples:7,builder:true});
    expect(r.players[1]!.score).toBe(3);
  });
  it("pig increases only its owner's winning final farm score",()=>{
    const board=[pt("city-twins",0,0),pt("city-cap",0,-1,2),pt("city-cap",0,1),pt("abbey",1,0),pt("abbey",1,1),pt("abbey",1,-1)];
    const s=fixture(board,[man("a",0,0,"f"),{...man("a",1,1,"f"),piece:"pig"},man("b",1,-1,"f")]);
    s.expansions={traders:true};s.players[0]!.meeples=6;s.players[0]!.pig=false;s.deck=[];
    const r=skip(s);
    expect(r.players[0]!.score).toBe(8);
    expect(r.players[1]!.score).toBe(6);
    expect(r.scoreLedger?.find(e=>e.kind==="field")?.awards[0]).toMatchObject({pigBonus:2});
    const pending=fixture(board,[man("a",0,0,"f")]);pending.expansions={traders:true};pending.players[0]!.pig=true;
    expect(pieceOptions(pending).pig).toEqual(["f"]);
    expect(pieceOptions({...pending,simplified:true}).pig).toBeUndefined();
  });
  it("combines both expansions through complete matches without losing pieces or points",()=>{
    for(let i=0;i<5;i++){
      let game=createGame(["a","b","c","d"],{inns:true,traders:true,short:i%2===0});
      let actions=0;
      const total=game.deck.length+game.board.length+1;
      while(game.phase!=="finished"&&actions++<total*3){
        if(game.phase==="tile"){
          const move=legalPlacements(game.board,game.currentTile!)[actions%legalPlacements(game.board,game.currentTile!).length]!;
          game=applyGameAction(game,game.currentPlayer,{type:"PLACE_TILE",...move});
        }else{
          const options=pieceOptions(game);
          const choices=Object.entries(options).flatMap(([piece,ids])=>ids.map(id=>({piece:piece as "normal"|"large"|"builder"|"pig",id})));
          const chosen=choices[actions%Math.max(1,choices.length)];
          game=chosen?applyGameAction(game,game.currentPlayer,{type:"PLACE_MEEPLE",piece:chosen.piece,featureId:chosen.id}):skip(game);
        }
        for(const p of game.players){
          const placed=game.meeples.filter(m=>m.player===p.id);
          expect(p.meeples+placed.filter(m=>(m.piece??"normal")==="normal").length).toBe(7);
          for(const piece of ["large","builder","pig"] as const)expect(Number(p[piece])+placed.filter(m=>m.piece===piece).length).toBe(1);
        }
      }
      expect(game.phase).toBe("finished");
      expect(game.board.length+game.discarded).toBe(total);
      expect(game.meeples).toHaveLength(0);
      expect(publicGame(game).scoreSummary?.every(s=>s.untracked===0)).toBe(true);
    }
  });
});
