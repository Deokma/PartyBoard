import * as T from 'three';

type Shape = 'block'|'stone'|'round'|'cone'|'peak'|'hex'|'bank'|'lip'|'post'|'gable'|'sail';
type Detail = { matrix:T.Matrix4; tint:T.Color };
type Stamps = Map<Shape,Detail[]>;

function prism(sail:boolean) {
  const shape = new T.Shape();
  shape.moveTo(-.5,-.5);
  shape.lineTo(.5,-.5);
  shape.lineTo(sail?-.5:0,.5);
  shape.closePath();
  const geometry=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});
  return geometry.translate(0,0,-.5);
}

/** Geometry is shared for the lifetime of one board, including its changing pieces. */
export class Workshop {
  readonly shapes:Record<Shape,T.BufferGeometry>={
    block:new T.BoxGeometry(1,1,1),
    stone:new T.DodecahedronGeometry(.5),
    round:new T.IcosahedronGeometry(.5,1),
    post:new T.CylinderGeometry(.5,.5,1,10),
    cone:new T.CylinderGeometry(.025,.5,1,8),
    peak:new T.ConeGeometry(.5,1,6),
    hex:new T.CylinderGeometry(.5,.5,1,6),
    bank:new T.CylinderGeometry(.45,.5,1,6),
    lip:new T.CylinderGeometry(.484,.5,1,6),
    gable:prism(false),
    sail:prism(true),
  };
  readonly paint=new T.MeshLambertMaterial({flatShading:true});

  dispose(){
    Object.values(this.shapes).forEach(shape=>shape.dispose());
    this.paint.dispose();
  }
}

function pose(x:number,y:number,z:number,yaw:number,roll:number,sx:number,sy:number,sz:number){
  const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,yaw,roll,'YXZ'));
  return matrix.scale(new T.Vector3(sx,sy,sz)).setPosition(x,y,z);
}

/** Build in local coordinates. Stamping a part creates no individual draw call. */
export class Parts {
  constructor(private readonly stamps:Stamps=new Map(), private readonly basis=new T.Matrix4()){}

  at(x:number,y:number,z:number,yaw=0,scale=1){
    return new Parts(this.stamps,this.basis.clone().multiply(pose(x,y,z,yaw,0,scale,scale,scale)));
  }

  put(kind:Shape,color:string,x:number,y:number,z:number,sx:number,sy:number,sz:number,yaw=0,roll=0){
    let bucket=this.stamps.get(kind);
    if(!bucket){bucket=[];this.stamps.set(kind,bucket)}
    const matrix=pose(x,y,z,yaw,roll,sx,sy,sz).premultiply(this.basis);
    bucket.push({matrix,tint:new T.Color(color)});
  }

  box(color:string,x:number,y:number,z:number,sx:number,sy:number,sz:number,yaw=0,roll=0){
    this.put('block',color,x,y,z,sx,sy,sz,yaw,roll);
  }

  group(shop:Workshop,shadow=true){
    const group=new T.Group();
    for(const [kind,items] of this.stamps){
      const mesh=new T.InstancedMesh(shop.shapes[kind],shop.paint,items.length);
      items.forEach((item,i)=>{
        mesh.setMatrixAt(i,item.matrix);
        mesh.setColorAt(i,item.tint);
      });
      mesh.castShadow=shadow;
      mesh.receiveShadow=true;
      mesh.name=kind;
      group.add(mesh);
    }
    return group;
  }
}

export function recycle(root:T.Object3D){
  root.traverse(node=>{if(node instanceof T.InstancedMesh)node.dispose()});
  root.removeFromParent();
}
