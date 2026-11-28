# STUDIO BRIEF — WALL-RUN LAB: THE WALL RUNNER SIMULATOR (for Google AI Studio)

## STRIP-DOWN DIRECTIVE (Lotty, Nov 27, 2026 — supersedes everything below where they conflict)
The full engine tree is too heavy — the app is having a hard time loading. **Strip the app down to its core elements. Delete all the extras.** What stays, and ONLY what stays:
- **The gun** (the player's weapon in first person)
- **The hands** (the kit first-person hands)
- **The wall-running mechanism** (plus the minimal test walls/course it needs)
Everything else goes — city, traffic, pedestrians, zombies, radio, crime, all of it. This lab is a movement instrument, nothing more.
**THE LEGS (Lotty):** when running on the wall the legs sit too far FORWARD and it looks awkward. Bring them back to a **realistic balance that plays good to the camera** — the body hangs off the wall naturally, legs trailing under the run, not kicked out in front of it.
**LEG VISIBILITY LAW (Lotty, Nov 27, 2026 — supersedes the framing above):** we don't need to see the legs at all in a normal wall run. The legs stay OUT of frame unless the player looks REALLY far down; only on a steep down-look should they enter the frame at all — and then only **barely, at the bottom right of the frame**, positioned **almost / a little BEHIND the player** (the body and legs trail behind-below the camera, never planted out in front of it). If the legs are readable in a level or slight-down view, they are too far forward — pull them back until they disappear from normal view.
**THE 4-SECOND LAW (Lotty):** a wall run lasts **about 4 seconds**, then it ENDS. At the end the player chooses:
- **JUMP** — leap off and carry the momentum onto ANOTHER wall (chaining), or
- **NOTHING** — do nothing and he **falls into a SLIDE down the wall**.
**THE SLIDE (Lotty):** the slide is escapable — he can get out of it — and if he **jumps off the wall before the slide ends, the jump BOUNCES EVEN HIGHER** (the slide converts downward speed into a bigger leap). Slide → jump is a power move, not a rescue.
**THE INPUT IS SIMPLE (Lotty):** all you do is **jump onto a wall while sprinting** — sprint is **LS down on an Xbox controller**, or **Shift** on keyboard. No extra buttons, no mode switch: jump + sprint + wall = run.
**UNARMED HANDS (Lotty):** when running (on the wall) UNARMED, show the hands **just a bit** in frame — a hint of them working, not a full arms showcase. And during the **wall slide, if unarmed, ONE ARM HOLDS ON TO THE WALL for stability** — palm/fingers pressed to the surface, braking and steadying the slide, while the body hangs off it.

## The simulation (read this first)
A runner's playground above Kaluga: a course of building faces built to be run on. The player hits a wall at speed and keeps going — sideways along glass and concrete, hands slapping for balance, weapon still in hand — then pushes off clean and lands running. This lab exists to HONE THE CONTROLS: the mount, the run, the dismount, tuned until they feel inevitable. Every weapon class rides the wall, including bare hands.

## Builder's Notes (machine precision)
- **Base:** the island engine tree in this repo (main @ 9d2b152). The FPS kit is the design of record for hands and weapons — `kit-reference/` holds hands.ts (the kit hands engine), playerKit.ts, and the weapon modules (futuristicGun, pistol, russianWeapons, sword, flashlight). Import the kit hands into the first-person view; do not rebuild hands from scratch.
- **The course:** a dedicated test scene — a circuit of building faces at varied angles/heights/materials (glass, concrete, brick), with marked mount zones, gaps to cross between faces, and a ground return. Buildings must be RUNNABLE AND DEMOUNTABLE EASILY: generous mount detection (entry angle + speed window), no pixel-perfect inputs; dismount = jump-off, drop-off, or run-off-the-end, all clean.
- **Controls to hone (the deliverable is feel, measured):** mount (sprint + contact at a runnable angle), wall-run state (gravity softened, slight outward lean, camera tilt into the wall), stamina of the run (a wall run decays — speed/duration law tuned on the course), dismount (leap with preserved momentum, or drop to ground roll-ready), re-mount chaining across faces.
- **Animation set — wall-run poses for EVERY weapon class:** UNARMED (both hands slap/grip the wall, alternating), PISTOL (one hand on wall, pistol hand free and ready), CARBINE + FULL-AUTO (weapon hand stays on the gun, support hand grazes the wall), SHOTGUN (same law, heavier sway), SWORD (blade hand free, off-hand on wall), FLASHLIGHT (beam sweeps the wall face). Hands articulate — fingers spread on contact, push off on dismount. Per-class, no shared shortcut poses.
- **Do-not-touch:** crimeDirector.ts, worldEventBus.ts, sharedWeapon.ts ballistics/spec, trafficSystem.ts. This lab owns movement + FP animation only.
- **Proof:** the course is playable start to finish; a per-class pass (run the course once per weapon class incl. unarmed); report mount/dismount success feel in plain words, frame cost, and the tuned constants (entry speed, entry angle, decay rate, leap boost) as a table.
