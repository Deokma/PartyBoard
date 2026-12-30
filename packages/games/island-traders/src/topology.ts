/** Integer lattice for pointy-top hexes. Shared corners and edges are exact IDs. */
export const RESOURCES=['wood','clay','grain','wool','ore'] as const;
export type Resource=typeof RESOURCES[number];
export type Terrain=Resource|'lagoon';
export type Point={x:number;y:number};
export type Vertex={id:string;x:number;y:number;tiles:string[];edges:string[];neighbors:string[];coastal:boolean};
export type Edge={id:string;a:string;b:string;tiles:string[]};
export type Tile={id:string;q:number;r:number;terrain:Terrain;number:number|null;vertices:string[];edges:string[]};
export type Island={tiles:Tile[];vertices:Record<string,Vertex>;edges:Record<string,Edge>};
const offsets=[[0,-2],[1,-1],[1,1],[0,2],[-1,1],[-1,-1]] as const;
const key=(x:number,y:number)=>x+','+y;
const edgeKey=(a:string,b:string)=>a<b?a+'|'+b:b+'|'+a;
const shuffle=<T>(a:T[],rng:()=>number)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
export function createIsland(rng=Math.random,radius:2|3=2):Island{
 const base:Terrain[]=['wood','wood','wood','wood','clay','clay','clay','grain','grain','grain','grain','wool','wool','wool','wool','ore','ore','ore'];
 const terrain=shuffle<Terrain>(radius===3?[...base,...base]:base,rng);
 const coordinates:{q:number;r:number}[]=[];
 for(let q=-radius;q<=radius;q++)for(let r=-radius;r<=radius;r++)if(Math.abs(q+r)<=radius)coordinates.push({q,r});
 const resourceCoords=coordinates.filter(p=>p.q!==0||p.r!==0);
 const adjacent=(a:{q:number;r:number},b:{q:number;r:number})=>Math.max(Math.abs(a.q-b.q),Math.abs(a.r-b.r),Math.abs(a.q+a.r-b.q-b.r))===1;
 // Pick four mutually non-neighbouring high-number locations. Bounded search.
 const candidates=shuffle([...resourceCoords],rng);let selected:{q:number;r:number}[]=[];
 for(const c of candidates){if(!selected.some(v=>adjacent(c,v)))selected.push(c);if(selected.length===4)break}
 if(selected.length!==4)selected=[{q:-2,r:0},{q:0,r:-2},{q:2,r:0},{q:0,r:2}];
 // A 3-coloring provides eight non-adjacent high-yield hexes on the expanded map.
 if(radius===3){const offset=Math.floor(rng()*3);selected=shuffle(resourceCoords.filter(c=>((c.q-c.r)%3+3)%3===offset),rng).slice(0,8);}
 const highBase=[6,6,8,8],otherBase=[2,3,3,4,4,5,5,9,9,10,10,11,11,12];
 const high=shuffle(radius===3?[...highBase,...highBase]:highBase,rng),other=shuffle(radius===3?[...otherBase,...otherBase]:otherBase,rng);
 const vertices:Record<string,Vertex>={},edges:Record<string,Edge>={},tiles:Tile[]=[];
 for(const {q,r} of coordinates){
  const id=key(q,r),isLagoon=q===0&&r===0,number=isLagoon?null:selected.some(c=>c.q===q&&c.r===r)?high.pop()!:other.pop()!,kind=isLagoon?'lagoon':terrain.pop()!;
  const cx=2*q+r,cy=3*r,vs=offsets.map(([dx,dy])=>key(cx+dx,cy+dy)),es=vs.map((a,i)=>edgeKey(a,vs[(i+1)%6]));
  tiles.push({id,q,r,terrain:kind,number,vertices:vs,edges:es});
  for(let i=0;i<6;i++){const v=vs[i],x=cx+offsets[i][0],y=cy+offsets[i][1];(vertices[v]??={id:v,x,y,tiles:[],edges:[],neighbors:[],coastal:false}).tiles.push(id);
   const a=vs[i],b=vs[(i+1)%6],e=es[i];(edges[e]??={id:e,a:a<b?a:b,b:a<b?b:a,tiles:[]}).tiles.push(id)}
 }
 for(const e of Object.values(edges)){vertices[e.a].edges.push(e.id);vertices[e.b].edges.push(e.id);vertices[e.a].neighbors.push(e.b);vertices[e.b].neighbors.push(e.a);if(e.tiles.length===1){vertices[e.a].coastal=true;vertices[e.b].coastal=true}}
 return {tiles,vertices,edges}
}
export function worldPoint(v:Point):Point{return {x:v.x*Math.sqrt(3)/2,y:v.y/2}}
export function center(t:Tile):Point{return worldPoint({x:2*t.q+t.r,y:3*t.r})}
