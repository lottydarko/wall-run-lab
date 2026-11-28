import * as THREE from 'three';
import { CourseBox, WallMaterialKind } from './courseData';

export interface WallCandidate {
  boxId: string;
  faceId: string;
  normalX: number;
  normalZ: number;
  /** Signed distance from player center to wall surface */
  distance: number;
  /** Width of this wall face in meters */
  faceLength: number;
  materialKind: WallMaterialKind;
}

export interface CollisionStepResult {
  grounded: boolean;
  hitCeiling: boolean;
  wallCandidate: WallCandidate | null;
}

/**
 * Zero-allocation collision solver for oriented boxes, sloped recovery ramps,
 * and runnable wall-face detection. Mutates `pos` and `vel` in place.
 */
export function resolveCourseCollision(
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  playerRadius: number,
  playerHeight: number,
  mountReach: number,
  boxes: readonly CourseBox[],
): CollisionStepResult {
  let grounded = false;
  let hitCeiling = false;
  let bestWall: WallCandidate | null = null;
  let bestWallScore = Infinity;

  const r = playerRadius;
  const maxDetect = r + mountReach;

  // 1. Floor / Ramp / Ceiling pass
  let bestGroundY = -Infinity;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const dx = pos.x - b.center.x;
    const dz = pos.z - b.center.z;

    // World -> Yaw-local
    const lx = dx * b.cosYaw - dz * b.sinYaw;
    const lz = dx * b.sinYaw + dz * b.cosYaw;

    const hx = b.halfExtents.x;
    const hy = b.halfExtents.y;
    const hz = b.halfExtents.z;

    if (b.pitchRad !== 0) {
      // Sloped recovery ramp
      const effHz = hz * b.cosPitch + hy * Math.abs(b.sinPitch);
      if (Math.abs(lx) <= hx + r * 0.45 && Math.abs(lz) <= effHz + r * 0.45) {
        const topY = b.center.y + (hy - lz * b.sinPitch) / b.cosPitch;
        if (pos.y <= topY + 0.42 && pos.y >= topY - 0.65 && vel.y <= 2.2) {
          if (topY > bestGroundY) bestGroundY = topY;
        }
      }
      continue;
    }

    const boxTop = b.center.y + hy;
    const boxBot = b.center.y - hy;

    if (Math.abs(lx) <= hx + r * 0.48 && Math.abs(lz) <= hz + r * 0.48) {
      // Landing / standing on top
      if (pos.y <= boxTop + 0.24 && pos.y >= boxTop - 0.52 && vel.y <= 1.2) {
        if (boxTop > bestGroundY) bestGroundY = boxTop;
      }
      // Head bonk on underside
      const headY = pos.y + playerHeight;
      if (headY >= boxBot && headY <= boxBot + 0.35 && vel.y > 0) {
        pos.y = boxBot - playerHeight;
        vel.y = 0;
        hitCeiling = true;
      }
    }
  }

  if (bestGroundY > -Infinity) {
    pos.y = bestGroundY;
    if (vel.y < 0) vel.y = 0;
    grounded = true;
  }

  // 2. Horizontal Wall Push-Out + Runnable Face Candidate Detection
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.pitchRad !== 0) continue; // Ramps handled purely as walkable surfaces

    const hy = b.halfExtents.y;
    const boxBot = b.center.y - hy;
    const boxTop = b.center.y + hy;

    // Skip boxes completely below feet (already stood on) or completely above head
    if (pos.y >= boxTop - 0.14 || pos.y + playerHeight <= boxBot + 0.12) {
      continue;
    }

    const dx = pos.x - b.center.x;
    const dz = pos.z - b.center.z;
    const lx = dx * b.cosYaw - dz * b.sinYaw;
    const lz = dx * b.sinYaw + dz * b.cosYaw;

    const hx = b.halfExtents.x;
    const hz = b.halfExtents.z;

    const cx = Math.max(-hx, Math.min(hx, lx));
    const cz = Math.max(-hz, Math.min(hz, lz));

    let vx = lx - cx;
    let vz = lz - cz;
    let dist = Math.hypot(vx, vz);

    let lnx = 0;
    let lnz = 0;
    let pen = 0;

    if (dist < 1e-5) {
      // Player center inside box bounds: push toward closest horizontal face
      const penX = hx - Math.abs(lx);
      const penZ = hz - Math.abs(lz);
      if (penX < penZ) {
        lnx = lx >= 0 ? 1 : -1;
        pen = penX + r;
      } else {
        lnz = lz >= 0 ? 1 : -1;
        pen = penZ + r;
      }
      dist = 0;
    } else {
      lnx = vx / dist;
      lnz = vz / dist;
      if (dist < r) {
        pen = r - dist;
      }
    }

    // Transform local outward normal -> world outward normal
    const wnx = lnx * b.cosYaw + lnz * b.sinYaw;
    const wnz = -lnx * b.sinYaw + lnz * b.cosYaw;

    if (pen > 0) {
      pos.x += wnx * pen;
      pos.z += wnz * pen;
      const vn = vel.x * wnx + vel.z * wnz;
      if (vn < 0) {
        vel.x -= wnx * vn;
        vel.z -= wnz * vn;
      }
      dist = r;
    }

    // Check if this wall face is runnable
    if (
      b.runnable &&
      dist <= maxDetect &&
      pos.y >= boxBot - 0.15 &&
      pos.y <= boxTop - 0.25
    ) {
      // Dominant face normal (ignore tiny corner bevels/endcaps < 3m)
      const isXFace = Math.abs(lnx) >= Math.abs(lnz);
      const faceLength = isXFace ? hz * 2 : hx * 2;
      if (faceLength >= 3.0) {
        const snapLnx = isXFace ? (lnx >= 0 ? 1 : -1) : 0;
        const snapLnz = isXFace ? 0 : lnz >= 0 ? 1 : -1;
        const fnx = snapLnx * b.cosYaw + snapLnz * b.sinYaw;
        const fnz = -snapLnx * b.sinYaw + snapLnz * b.cosYaw;
        const faceId = `${b.id}:${isXFace ? (snapLnx > 0 ? 'px' : 'nx') : snapLnz > 0 ? 'pz' : 'nz'}`;

        // Prefer closest runnable wall face
        if (dist < bestWallScore) {
          bestWallScore = dist;
          bestWall = {
            boxId: b.id,
            faceId,
            normalX: fnx,
            normalZ: fnz,
            distance: dist,
            faceLength,
            materialKind: b.materialKind,
          };
        }
      }
    }
  }

  return { grounded, hitCeiling, wallCandidate: bestWall };
}
