import { Vector3, type InstancedMesh, type Camera } from 'three';

type Motion = 'tile' | 'building' | 'figure';
interface Track {
  index: number;
  y: number;
  height: number;
  motion: Motion;
  age: number;
}
const ramp = (t: number) => Math.min(1, Math.max(0, t));

/** Keep only the changing values of newly placed instances. Geometry, draw
 * calls and final transforms stay identical to those of a static game. */
export class Arrivals {
  private batches = new Map<InstancedMesh, Track[]>();
  add(mesh: InstancedMesh, index: number, motion: Motion) {
    const data = mesh.instanceMatrix.array;
    const tracks = this.batches.get(mesh) ?? [];
    const delay = motion === 'building' ? 170 + (data[index*16+12] % 1 + .5)*60 : 0;
    tracks.push({ index, y: data[index*16+13], height: data[index*16+5], motion, age: -delay });
    this.batches.set(mesh, tracks);
  }
  remove(mesh: InstancedMesh) { this.batches.delete(mesh); }
  get active() { return this.batches.size > 0; }
  update(dt: number) {
    for (const [mesh, tracks] of this.batches) {
      const matrix = mesh.instanceMatrix;
      let active = false;
      for (const track of tracks) {
        track.age += dt;
        const { motion, index, age, y, height } = track;
        const t = ramp(age / (motion === 'figure' ? 360 : 320));
        active ||= t < 1;
        const fall = ramp(age / 270);
        const lift = .36*(1-fall*fall);
        const scale = motion === 'building' ? Math.max(.001, 1 + (t-1)**2 * (2*(t-1)+1)) : 1;
        const offset = motion === 'figure' ? .48*(1-t)**3 + .04*Math.sin(t*Math.PI*2)**2 : lift;
        matrix.array[index*16+5] = height * scale;
        matrix.array[index*16+13] = .066 + (y-.066)*scale + offset;
      }
      matrix.addUpdateRange(tracks[0].index*16, (tracks[tracks.length-1].index-tracks[0].index+1)*16);
      matrix.needsUpdate = true;
      if (!active) this.batches.delete(mesh);
    }
  }
}

interface Label { point: Vector3; node: HTMLDivElement }
export class WorldLabels {
  private labels = new Set<Label>();
  private projection = new Vector3();
  constructor(private host: HTMLDivElement) {}
  private add(point: Vector3, kind: string) {
    const node = document.createElement('div');
    node.className = 'tk-world-label ' + kind;
    node.ariaHidden = 'true';
    this.host.append(node);
    const label = { point, node };
    this.labels.add(label);
    return label;
  }
  chimney(x: number, y: number, z: number, phase: number) {
    const { node } = this.add(new Vector3(x,y,z), 'tk-smoke');
    node.style.setProperty('--phase', -phase + 's');
    node.append(document.createElement('i'));
  }
  flag(x: number, z: number, gains: {color:string; delta:number}[] = []) {
    for (const old of this.labels) {
      if(old.point.x===x && old.point.z===z && old.node.classList.contains('tk-award')) {
        old.node.remove();
        this.labels.delete(old);
      }
    }
    const label = this.add(new Vector3(x, .25, z), 'tk-award');
    const flag = document.createElement('span');
    flag.className = 'tk-pennant';
    if (!gains.length) flag.textContent = '✦';
    for (const {color, delta} of gains) {
      const item = document.createElement('b');
      item.style.setProperty('--owner',color);
      item.textContent = '+' + delta;
      flag.append(item);
    }
    label.node.append(flag);
    flag.onanimationend = () => {
      label.node.remove();
      this.labels.delete(label);
    };
  }
  project(camera: Camera, w: number, h: number, scale: number) {
    for (const {point, node} of this.labels) {
      const v = this.projection.copy(point).project(camera);
      const smoke = node.classList.contains('tk-smoke');
      const x = (1+v.x)*w/2, y = (1-v.y)*h/2;
      node.style.transform = smoke
        ? `translate3d(${x}px,${y}px,0) scale(${Math.min(1.5,scale/260)})`
        : `translate3d(${Math.max(58,Math.min(w-58,x))}px,${Math.max(90,Math.min(h-8,y))}px,0)`;
    }
  }
  clear(smokeOnly = false) {
    for (const label of this.labels) {
      if (smokeOnly && !label.node.classList.contains('tk-smoke')) continue;
      label.node.remove();
      this.labels.delete(label);
    }
  }
}
