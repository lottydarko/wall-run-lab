import * as THREE from 'three';
import { createBlackLeatherGloveTextures } from './textures';

export interface LegsAnimationState {
  dt: number;
  elapsed: number;
  /** Horizontal speed m/s */
  horizSpeed: number;
  /** Vertical velocity m/s */
  verticalVel: number;
  isGrounded: boolean;
  isSprinting: boolean;
  crouchBlend: number;
  groundSlideBlend: number;
  /** 0..1 active wall-run blend */
  wallRunBlend: number;
  /** 0..1 active wall-slide blend */
  wallSlideBlend: number;
  /** -1 = wall on left, +1 = wall on right, 0 = none */
  wallSide: -1 | 0 | 1;
  /** Stride cycle phase in radians */
  stridePhase: number;
  /** Player eye height above feet (meters) */
  eyeHeight: number;
}

export interface FirstPersonLegsRig {
  root: THREE.Group;
  update: (state: LegsAnimationState) => void;
  dispose: () => void;
}

function createTacticalPantTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const size = 128;
  const cM = document.createElement('canvas');
  cM.width = size;
  cM.height = size;
  const ctxM = cM.getContext('2d')!;
  ctxM.fillStyle = '#1b2028';
  ctxM.fillRect(0, 0, size, size);

  const cR = document.createElement('canvas');
  cR.width = size;
  cR.height = size;
  const ctxR = cR.getContext('2d')!;
  ctxR.fillStyle = 'rgb(198,198,198)';
  ctxR.fillRect(0, 0, size, size);

  // Ripstop tactical weave micro-grid
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const shade = 24 + ((x * 7 + y * 13) % 10);
      ctxM.fillStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
      ctxM.fillRect(x, y, 3, 3);
    }
  }

  const map = new THREE.CanvasTexture(cM);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(4, maxAnisotropy || 1);

  const roughnessMap = new THREE.CanvasTexture(cR);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);

  return {
    map,
    roughnessMap,
    dispose() {
      map.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * First-person articulated tactical lower-body rig (pelvis, thighs, knees,
 * shins, boots). Anchored rearward of the eye plane so legs trail naturally
 * underneath the player during wall-runs and slides rather than kicking forward
 * awkwardly in front of the camera.
 */
export function createFirstPersonLegs(maxAnisotropy: number): FirstPersonLegsRig {
  const root = new THREE.Group();
  root.name = 'FirstPersonLegsRoot';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const pantTex = createTacticalPantTexture(maxAnisotropy);
  const bootTex = createBlackLeatherGloveTextures(maxAnisotropy);
  const disposables: Array<{ dispose: () => void }> = [pantTex, bootTex];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const pantMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pantTex.map,
    roughnessMap: pantTex.roughnessMap,
    roughness: 0.86,
    metalness: 0.06,
  });

  const kneePadMat = new THREE.MeshStandardMaterial({
    color: 0x12151a,
    roughness: 0.56,
    metalness: 0.22,
  });

  const bootMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bootTex.map,
    normalMap: bootTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: bootTex.roughnessMap,
    roughness: 0.62,
    metalness: 0.14,
  });

  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x0c0e11,
    roughness: 0.9,
    metalness: 0.05,
  });

  disposables.push(pantMat, kneePadMat, bootMat, soleMat);

  // Subtle waist/belt pelvis block (hidden behind eye unless tilted deeply)
  const pelvisMesh = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.11, 0.16, 4, 12)),
    pantMat,
  );
  pelvisMesh.rotation.z = Math.PI / 2;
  pelvisMesh.position.set(0, 0.02, 0.02);
  bodyPivot.add(pelvisMesh);

  interface SingleLegRig {
    hipPivot: THREE.Group;
    kneePivot: THREE.Group;
    anklePivot: THREE.Group;
  }

  const buildLeg = (sideSign: -1 | 1): SingleLegRig => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(sideSign * 0.105, -0.02, 0);
    bodyPivot.add(hipPivot);

    // Thigh (0.42m drop from hip)
    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.072, 0.29, 5, 14)),
      pantMat,
    );
    thigh.position.set(0, -0.21, 0);
    hipPivot.add(thigh);

    // Knee articulation
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.43, 0);
    hipPivot.add(kneePivot);

    const kneePad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.102, 0.095, 0.068)),
      kneePadMat,
    );
    kneePad.position.set(0, -0.01, -0.044);
    kneePivot.add(kneePad);

    // Shin (0.40m drop from knee)
    const shin = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.054, 0.28, 5, 14)),
      pantMat,
    );
    shin.position.set(0, -0.20, 0);
    kneePivot.add(shin);

    // Ankle + Tactical Boot
    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.40, 0);
    kneePivot.add(anklePivot);

    const bootShaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.054, 0.058, 0.13, 12)),
      bootMat,
    );
    bootShaft.position.set(0, 0.02, 0.005);
    anklePivot.add(bootShaft);

    const bootFoot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.096, 0.068, 0.235)),
      bootMat,
    );
    bootFoot.position.set(0, -0.036, -0.055);
    anklePivot.add(bootFoot);

    const bootToe = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.048, 10, 8)),
      bootMat,
    );
    bootToe.scale.set(1.0, 0.68, 1.15);
    bootToe.position.set(0, -0.040, -0.155);
    anklePivot.add(bootToe);

    const bootSole = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.102, 0.024, 0.252)),
      soleMat,
    );
    bootSole.position.set(0, -0.072, -0.058);
    anklePivot.add(bootSole);

    return { hipPivot, kneePivot, anklePivot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  let smoothWallRoll = 0;
  let smoothLeanX = 0;
  let smoothBackZ = 0.22;
  let smoothHipY = 0.90;

  return {
    root,
    update(s: LegsAnimationState) {
      const dt = Math.min(s.dt, 0.05);
      const speed01 = THREE.MathUtils.clamp(s.horizSpeed / 9.5, 0, 1.35);
      const wallBlend = Math.max(s.wallRunBlend, s.wallSlideBlend);

      // Anchor hips slightly behind eye plane (+Z) so level horizon view stays
      // clean, while looking down (-pitch) or down + toward the wall clearly
      // reveals the thighs, kneepads, shins, and boots in athletic balance.
      const targetBackZ =
        0.10 -
        s.wallRunBlend * 0.04 -
        s.wallSlideBlend * 0.05 -
        s.groundSlideBlend * 0.34;
      const targetHipY =
        Math.max(0.42, s.eyeHeight - 0.72) -
        s.wallRunBlend * 0.04 -
        s.wallSlideBlend * 0.10 -
        s.groundSlideBlend * 0.28;

      // Body hangs slightly outward off the wall during wall-run and wall-slide
      const targetLeanX =
        s.wallSide !== 0
          ? -s.wallSide * (s.wallRunBlend * 0.08 + s.wallSlideBlend * 0.12)
          : 0;
      // Tilt pelvis so inner leg plants up along the wall face while outer hangs beneath
      const targetWallRoll =
        s.wallSide !== 0
          ? s.wallSide * (s.wallRunBlend * 0.38 + s.wallSlideBlend * 0.28)
          : 0;

      smoothBackZ = THREE.MathUtils.damp(smoothBackZ, targetBackZ, 12, dt);
      smoothHipY = THREE.MathUtils.damp(smoothHipY, targetHipY, 12, dt);
      smoothLeanX = THREE.MathUtils.damp(smoothLeanX, targetLeanX, 11, dt);
      smoothWallRoll = THREE.MathUtils.damp(smoothWallRoll, targetWallRoll, 11, dt);

      bodyPivot.position.set(smoothLeanX, smoothHipY, smoothBackZ);
      bodyPivot.rotation.set(
        s.groundSlideBlend * -0.78 - s.wallRunBlend * 0.04,
        0,
        smoothWallRoll,
      );

      // Base grounded idle / run gait (+hip.x = forward, -knee.x = anatomical backward bend)
      const strideSin = Math.sin(s.stridePhase);
      const strideCos = Math.cos(s.stridePhase);

      const amp = s.isGrounded
        ? (0.12 + speed01 * 0.38) * (1 - s.groundSlideBlend)
        : 0.12;

      // Ground run: neutral under-hip balance, visible when looking down
      let lHipX = 0.02 + strideSin * amp;
      let rHipX = 0.02 - strideSin * amp;
      let lKneeX = -0.16 - Math.max(0, -strideSin) * (0.28 + speed01 * 0.56) - Math.max(0, strideCos) * 0.16 * speed01;
      let rKneeX = -0.16 - Math.max(0, strideSin) * (0.28 + speed01 * 0.56) - Math.max(0, -strideCos) * 0.16 * speed01;
      let lHipZ = -0.04;
      let rHipZ = 0.04;
      let lAnkleX = -lHipX * 0.35;
      let rAnkleX = -rHipX * 0.35;

      // Airborne tuck
      if (!s.isGrounded && wallBlend < 0.05) {
        const fallTuck = THREE.MathUtils.clamp(-s.verticalVel * 0.04, -0.10, 0.24);
        lHipX = 0.24 + fallTuck * 0.3 + Math.sin(s.elapsed * 3.1) * 0.05;
        rHipX = -0.08 + fallTuck * 0.2 - Math.sin(s.elapsed * 3.1) * 0.05;
        lKneeX = -0.62;
        rKneeX = -0.44;
      }

      // Ground baseball slide
      if (s.groundSlideBlend > 0.02) {
        const gs = s.groundSlideBlend;
        lHipX = THREE.MathUtils.lerp(lHipX, 1.05, gs);
        lKneeX = THREE.MathUtils.lerp(lKneeX, -0.26, gs);
        rHipX = THREE.MathUtils.lerp(rHipX, 0.52, gs);
        rKneeX = THREE.MathUtils.lerp(rKneeX, -1.25, gs);
      }

      // WALL-RUN GAIT:
      // Inner leg angles cleanly onto the wall face and drives in stride;
      // outer leg trails slightly lower beneath the hip for natural balance.
      // Clearly visible when looking down & toward the wall side.
      if (s.wallRunBlend > 0.01 && s.wallSide !== 0) {
        const wb = s.wallRunBlend;
        const wrStride = Math.sin(s.stridePhase * 1.15);
        const wrCos = Math.cos(s.stridePhase * 1.15);

        const innerHip = 0.14 + wrStride * 0.44;
        const outerHip = -0.06 - wrStride * 0.38;
        const innerKnee = -0.52 - Math.max(0, -wrStride) * 0.58 - Math.max(0, wrCos) * 0.18;
        const outerKnee = -0.38 - Math.max(0, wrStride) * 0.52 - Math.max(0, -wrCos) * 0.16;

        if (s.wallSide === -1) {
          // Left wall: left leg plants high along left wall (-X), right leg balances below
          lHipX = THREE.MathUtils.lerp(lHipX, innerHip, wb);
          lKneeX = THREE.MathUtils.lerp(lKneeX, innerKnee, wb);
          lHipZ = THREE.MathUtils.lerp(lHipZ, -0.34, wb);
          lAnkleX = THREE.MathUtils.lerp(lAnkleX, 0.22 - wrStride * 0.25, wb);
          rHipX = THREE.MathUtils.lerp(rHipX, outerHip, wb);
          rKneeX = THREE.MathUtils.lerp(rKneeX, outerKnee, wb);
          rHipZ = THREE.MathUtils.lerp(rHipZ, -0.04, wb);
          rAnkleX = THREE.MathUtils.lerp(rAnkleX, 0.12 + wrStride * 0.22, wb);
        } else {
          // Right wall: right leg plants high along right wall (+X), left leg balances below
          rHipX = THREE.MathUtils.lerp(rHipX, innerHip, wb);
          rKneeX = THREE.MathUtils.lerp(rKneeX, innerKnee, wb);
          rHipZ = THREE.MathUtils.lerp(rHipZ, 0.34, wb);
          rAnkleX = THREE.MathUtils.lerp(rAnkleX, 0.22 - wrStride * 0.25, wb);
          lHipX = THREE.MathUtils.lerp(lHipX, outerHip, wb);
          lKneeX = THREE.MathUtils.lerp(lKneeX, outerKnee, wb);
          lHipZ = THREE.MathUtils.lerp(lHipZ, 0.04, wb);
          lAnkleX = THREE.MathUtils.lerp(lAnkleX, 0.12 + wrStride * 0.22, wb);
        }
      }

      // WALL-SLIDE POSE:
      // Inner knee tucked & braced firmly into the wall face, outer leg hanging underneath.
      if (s.wallSlideBlend > 0.01 && s.wallSide !== 0) {
        const sb = s.wallSlideBlend;
        const jitter = Math.sin(s.elapsed * 26.0) * 0.025;
        const innerSlideHip = 0.34 + jitter;
        const innerSlideKnee = -0.92;
        const outerSlideHip = 0.06 - jitter * 0.5;
        const outerSlideKnee = -0.46;

        if (s.wallSide === -1) {
          lHipX = THREE.MathUtils.lerp(lHipX, innerSlideHip, sb);
          lKneeX = THREE.MathUtils.lerp(lKneeX, innerSlideKnee, sb);
          lHipZ = THREE.MathUtils.lerp(lHipZ, -0.34, sb);
          lAnkleX = THREE.MathUtils.lerp(lAnkleX, 0.28, sb);
          rHipX = THREE.MathUtils.lerp(rHipX, outerSlideHip, sb);
          rKneeX = THREE.MathUtils.lerp(rKneeX, outerSlideKnee, sb);
          rHipZ = THREE.MathUtils.lerp(rHipZ, 0.04, sb);
          rAnkleX = THREE.MathUtils.lerp(rAnkleX, -0.15, sb);
        } else {
          rHipX = THREE.MathUtils.lerp(rHipX, innerSlideHip, sb);
          rKneeX = THREE.MathUtils.lerp(rKneeX, innerSlideKnee, sb);
          rHipZ = THREE.MathUtils.lerp(rHipZ, 0.34, sb);
          rAnkleX = THREE.MathUtils.lerp(rAnkleX, 0.28, sb);
          lHipX = THREE.MathUtils.lerp(lHipX, outerSlideHip, sb);
          lKneeX = THREE.MathUtils.lerp(lKneeX, outerSlideKnee, sb);
          lHipZ = THREE.MathUtils.lerp(lHipZ, -0.04, sb);
          lAnkleX = THREE.MathUtils.lerp(lAnkleX, -0.15, sb);
        }
      }

      leftLeg.hipPivot.rotation.set(lHipX, 0, lHipZ);
      leftLeg.kneePivot.rotation.set(lKneeX, 0, 0);
      leftLeg.anklePivot.rotation.set(lAnkleX, 0, 0);

      rightLeg.hipPivot.rotation.set(rHipX, 0, rHipZ);
      rightLeg.kneePivot.rotation.set(rKneeX, 0, 0);
      rightLeg.anklePivot.rotation.set(rAnkleX, 0, 0);
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
