import * as THREE from 'three';

interface ChunkCell {
  key: string;
  cx: number;
  cz: number;
  objects: THREE.Object3D[];
  visible: boolean;
}

/**
 * Spatial chunk streaming & "render as you see" frustum culling manager.
 * Groups world props into grid cells (default 52m × 52m) and only keeps cells
 * visible inside the camera's view distance or immediate close-range buffer.
 */
export class ValleyChunkStreamer {
  private readonly cellSize: number;
  private readonly maxDist: number;
  private readonly cells = new Map<string, ChunkCell>();
  private readonly forward = new THREE.Vector3();

  constructor(cellSize = 52, maxDist = 215) {
    this.cellSize = cellSize;
    this.maxDist = maxDist;
  }

  add(obj: THREE.Object3D, x = obj.position.x, z = obj.position.z): void {
    const cx = Math.floor(x / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    const key = `${cx},${cz}`;
    let cell = this.cells.get(key);
    if (!cell) {
      cell = { key, cx, cz, objects: [], visible: true };
      this.cells.set(key, cell);
    }
    cell.objects.push(obj);
  }

  update(camera: THREE.PerspectiveCamera, playerX: number, playerZ: number): {
    visible: number;
    total: number;
  } {
    camera.getWorldDirection(this.forward);
    const fx = this.forward.x;
    const fz = this.forward.z;
    const fLen = Math.hypot(fx, fz) || 1;
    const nfx = fx / fLen;
    const nfz = fz / fLen;

    const maxSq = this.maxDist * this.maxDist;
    const closeAlwaysSq = 95 * 95;
    let visibleCount = 0;

    this.cells.forEach((cell) => {
      const centerX = (cell.cx + 0.5) * this.cellSize;
      const centerZ = (cell.cz + 0.5) * this.cellSize;
      const dx = centerX - playerX;
      const dz = centerZ - playerZ;
      const distSq = dx * dx + dz * dz;

      let show = false;
      if (distSq <= closeAlwaysSq) {
        // Immediate ring around player stays loaded for instant 360° turning
        show = true;
      } else if (distSq <= maxSq) {
        // Beyond close ring, only render chunks in front hemisphere ("render as you see")
        const dot = (dx * nfx + dz * nfz) / Math.sqrt(distSq);
        show = dot > -0.18;
      }

      if (show !== cell.visible) {
        cell.visible = show;
        for (let i = 0; i < cell.objects.length; i++) {
          cell.objects[i].visible = show;
        }
      }
      if (show) visibleCount++;
    });

    return { visible: visibleCount, total: this.cells.size };
  }
}
