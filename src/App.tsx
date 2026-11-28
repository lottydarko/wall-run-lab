import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import {
  DEFAULT_PLAYER_CONFIG,
  PlayerWeaponId,
  WEAPON_LABELS,
  WEAPON_ORDER,
} from './fps/playerKit';
import { buildWallRunCourseSpec } from './lab/courseData';
import { WallRunEngine, WallRunTelemetry } from './lab/WallRunEngine';

const COURSE_CHECKPOINTS = buildWallRunCourseSpec().checkpoints;

const SHORT_WEAPON_NAMES: Record<PlayerWeaponId, string> = {
  pistol9mm: '1 · Pistol',
  futuristic: '2 · VX-9',
  rustSmg: '3 · PP-41',
  retroSmg: '4 · AK-74M',
  rustShotgun: '5 · KS-23',
  sword: '6 · Katana',
  flashlight: '7 · Light',
  unarmed: '8 · Unarmed',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WallRunEngine | null>(null);

  const [muted, setMuted] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const [telemetry, setTelemetry] = useState<WallRunTelemetry>({
    weaponId: 'pistol9mm',
    weaponLabel: WEAPON_LABELS.pistol9mm,
    ammo: 15,
    maxAmmo: 15,
    isAds: false,
    adsBlend: 0,
    isReloading: false,
    isSprinting: false,
    isCrouching: false,
    isSliding: false,
    isGrounded: true,
    isPointerLocked: false,
    flashlightOn: true,
    parkourState: 'ground',
    wallRunTimer: 0,
    wallRunMaxSec: DEFAULT_PLAYER_CONFIG.wallRun.maxDurationSec,
    wallSide: 0,
    wallMaterial: null,
    wallSlideTimer: 0,
    canPowerBounce: false,
    lastBounceUpVel: 0,
    speedMps: 0,
    gamepadConnected: false,
    checkpointLabel: '01 · Launch Deck',
    position: { x: 0, y: 1.66, z: 2 } as WallRunTelemetry['position'],
    yaw: 0,
    pitch: 0,
    cameraMotionX: 0,
    cameraMotionY: 0,
    speedBlur: 0,
    flashIntensity: 0,
    fps: 60,
    frameMs: 16.7,
  });

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new WallRunEngine(el, (snap) => {
      setTelemetry(snap);
    });
    engineRef.current = engine;

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.setMuted(next);
  };

  const isWallRun = telemetry.parkourState === 'wallRun';
  const isWallRunUp = telemetry.parkourState === 'wallRunUp';
  const isWallSlide = telemetry.parkourState === 'wallSlide';
  const isLedgeHang = telemetry.parkourState === 'ledgeHang';
  const isLedgeClimb = telemetry.parkourState === 'ledgeClimb';
  const isArmClimb = telemetry.parkourState === 'armClimb';
  const wallPct = Math.max(
    0,
    Math.min(100, (1 - telemetry.wallRunTimer / telemetry.wallRunMaxSec) * 100),
  );
  const crossSpreadPx = Math.round(
    5 + Math.min(14, telemetry.speedMps * 1.1) + (isWallRun || isWallRunUp ? 4 : 0),
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b1016] text-slate-100">
      {/* Full-Viewport 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Crisp Dynamic Crosshair (fades smoothly during ADS, Ledge Hang, or Arm Climb) */}
      <div
        className="pointer-events-none fixed inset-0 flex items-center justify-center transition-opacity duration-100"
        style={{
          opacity:
            isLedgeHang || isLedgeClimb || isArmClimb
              ? 0.22
              : Math.max(0, 1 - telemetry.adsBlend * 1.4),
        }}
      >
        <div className="relative w-12 h-12 flex items-center justify-center">
          <div className="w-1 h-1 bg-slate-100/90" />
          <div
            className="absolute w-2 h-px bg-slate-100/75"
            style={{ transform: `translateX(${-crossSpreadPx - 4}px)` }}
          />
          <div
            className="absolute w-2 h-px bg-slate-100/75"
            style={{ transform: `translateX(${crossSpreadPx + 4}px)` }}
          />
          <div
            className="absolute h-2 w-px bg-slate-100/75"
            style={{ transform: `translateY(${-crossSpreadPx - 4}px)` }}
          />
          <div
            className="absolute h-2 w-px bg-slate-100/75"
            style={{ transform: `translateY(${crossSpreadPx + 4}px)` }}
          />
        </div>
      </div>

      {/* Top-Left: Minimal Zone + FPS */}
      <div className="pointer-events-none fixed top-4 left-5 z-10 flex flex-col gap-0.5">
        <div className="font-display text-xs tracking-[0.18em] uppercase text-slate-300 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
          {telemetry.checkpointLabel}
        </div>
        <div className="font-mono-hud text-[11px] text-slate-400 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
          {telemetry.fps} FPS · {telemetry.frameMs} ms
          {telemetry.gamepadConnected ? ' · XBOX PAD' : ''}
        </div>
      </div>

      {/* Top-Center: Active Wall-Run / Run-Up / Arm-Climb / Wall-Slide / Ledge Cue */}
      {(isWallRun || isWallRunUp || isWallSlide || isLedgeHang || isLedgeClimb || isArmClimb) && (
        <div className="pointer-events-none fixed top-5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 bg-slate-950/85 border border-slate-700/70 px-4 py-2 rounded">
          <div className="flex items-center gap-3 text-xs font-mono-hud tracking-wider uppercase">
            <span
              className={
                isWallSlide || isLedgeHang
                  ? 'text-amber-400 font-semibold'
                  : isArmClimb || isWallRunUp
                    ? 'text-cyan-300 font-semibold'
                    : 'text-sky-300 font-semibold'
              }
            >
              {isLedgeHang
                ? 'GRIPPING LEDGE TOP · B / C TO DROP'
                : isLedgeClimb
                  ? 'HOISTING UP ONTO PLATFORM...'
                  : isArmClimb
                    ? 'ARM CLIMB · W/S CLIMB · A/D TRAVERSE · JUMP (A / SPACE) LEAP · B / C DROP'
                    : isWallRunUp
                      ? 'WALL RUN-UP · REACHING LEDGE · JUMP TO KICK OFF'
                      : isWallSlide
                        ? 'WALL SLIDE — SHOOT OR JUMP FOR POWER BOUNCE'
                        : `WALL RUN · ${telemetry.wallSide < 0 ? 'LEFT' : 'RIGHT'} ${(telemetry.wallMaterial ?? 'WALL').toUpperCase()}`}
            </span>
            {(isWallRun || isWallSlide) && (
              <span className="text-slate-200">
                {isWallRun
                  ? `${Math.max(0, telemetry.wallRunMaxSec - telemetry.wallRunTimer).toFixed(1)}s`
                  : `${telemetry.wallSlideTimer.toFixed(1)}s`}
              </span>
            )}
          </div>
          {isWallRun && (
            <div className="w-64 h-1.5 bg-slate-800 rounded-sm overflow-hidden">
              <div
                className={`h-full transition-[width] duration-75 ${
                  wallPct < 25 ? 'bg-amber-400' : 'bg-sky-400'
                }`}
                style={{ width: `${wallPct}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Pointer-Lock Quick Prompt (only when mouse isn't locked) */}
      {!telemetry.isPointerLocked && (
        <button
          type="button"
          onClick={() => engineRef.current?.requestPointerLock()}
          className="fixed top-4 right-5 z-20 px-3.5 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold tracking-wider uppercase shadow-lg transition-colors cursor-pointer"
        >
          Click Viewport / Play (ESC unlocks)
        </button>
      )}

      {/* Bottom-Right: Weapon, Ammo & Speedometer */}
      <div className="pointer-events-none fixed bottom-4 right-5 z-10 flex flex-col items-end gap-1">
        <div className="flex items-baseline gap-2.5">
          <span className="font-display font-mono-hud text-4xl font-semibold text-slate-50 leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
            {telemetry.speedMps.toFixed(1)}
          </span>
          <span className="font-mono-hud text-[11px] uppercase tracking-widest text-slate-400">
            m/s
          </span>
        </div>
        <div className="font-mono-hud text-xs text-slate-200 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
          {telemetry.weaponLabel}
          {telemetry.maxAmmo > 0 && (
            <span className="ml-2 text-amber-300 font-semibold">
              {telemetry.isReloading
                ? 'RELOADING...'
                : `${telemetry.ammo} / ${telemetry.maxAmmo}`}
            </span>
          )}
        </div>
      </div>

      {/* Bottom-Left: Collapsible Compact Lab Dock (Default Collapsed to Keep Viewport Clear) */}
      <div className="fixed bottom-4 left-5 z-20 flex flex-col items-start gap-2">
        {dockOpen && (
          <div className="w-[460px] max-w-[calc(100vw-2.5rem)] rounded border border-slate-700/80 bg-[#0b1016]/95 p-3 shadow-2xl flex flex-col gap-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
              <span className="font-display uppercase tracking-wider text-slate-200 font-semibold">
                Wall-Run Lab · Arsenal & Checkpoints
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => engineRef.current?.respawn()}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                  title="Respawn at checkpoint (G)"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset (G)</span>
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  title={muted ? 'Unmute audio' : 'Mute audio'}
                >
                  {muted ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {WEAPON_ORDER.map((wid) => (
                <button
                  key={wid}
                  type="button"
                  onClick={() => engineRef.current?.switchWeapon(wid)}
                  className={`px-2 py-1 rounded text-left font-mono-hud text-[11px] truncate cursor-pointer transition-colors ${
                    telemetry.weaponId === wid
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'bg-slate-800/90 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  {SHORT_WEAPON_NAMES[wid]}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1">
              {COURSE_CHECKPOINTS.map((cp, idx) => (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => engineRef.current?.respawn(idx)}
                  className="px-2 py-1 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 font-mono-hud text-[11px] cursor-pointer"
                >
                  {cp.label}
                </button>
              ))}
            </div>

            <div className="font-mono-hud text-[11px] text-slate-400 leading-relaxed border-t border-slate-800 pt-1.5">
              Sprint (<span className="text-slate-200">Shift / LS Down</span>) +{' '}
              <span className="text-slate-200">Jump (Space / A)</span> + Wall ={' '}
              <span className="text-sky-300">Wall Run (4.0s)</span>. Sprint head-on
              at short walls to <span className="text-cyan-300">Run Up</span>, jump onto
              cyan grip walls to <span className="text-cyan-300">Arm Climb</span>, or
              wait for <span className="text-amber-300">Wall Slide</span> →{' '}
              <span className="text-amber-300">Jump</span> = Power Bounce. LT Aim · RT
              Fire · B/C Crouch · X/R Reload · Y/Q Swap.
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setDockOpen((o) => !o)}
          className="px-3 py-1.5 rounded border border-slate-700/80 bg-[#0b1016]/90 hover:bg-slate-900 text-slate-200 text-xs font-mono-hud flex items-center gap-2 shadow-lg cursor-pointer"
        >
          <span>LAB CONTROLS (H)</span>
          {dockOpen ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </div>
  );
}
