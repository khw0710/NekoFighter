# NekoFighter architecture

## Current vertical slice

The prototype intentionally has no runtime dependencies:

```text
index.html   page structure and controls
styles.css   responsive presentation
game.js      fixed-step simulation, input, Canvas rendering, and generated audio
tests/       deterministic headless gameplay smoke test
```

It supports offline loading, two players on one keyboard, 2.5D movement,
attacks, guarding, projectiles, rounds, and match results.

## Target boundaries

As the project grows, use four explicit areas:

```text
engine/    deterministic simulation and platform adapters
content/   original cats, stages, effects, audio, and declarative gameplay data
tools/     content validation, preview, hitbox editing, and build scripts
tests/     simulation, replay, browser, performance, and networking tests
```

Dependencies should point inward: content is consumed by the engine, while the
engine does not contain knowledge of a particular cat or Hong Kong stage.

## Simulation

- Advance authoritative gameplay at a fixed 60 Hz.
- Express controls as per-tick input values rather than reading the keyboard
  throughout game logic.
- Keep simulation state serializable and avoid using wall-clock time or random
  values without an explicit seed.
- Separate visual-only effects, camera shake, and audio from authoritative
  combat state.
- Generate a compact state hash periodically for replay and desync checks.

Rendering may interpolate between simulation steps, but it must never decide
damage, collision, round results, or energy use.

## Input adapters

Keyboard, gamepad, touch, replay, and remote-network input should implement the
same logical actions: horizontal movement, depth movement, attack, special,
guard, pause, and menu navigation. This prevents new platforms from creating
new combat rules.

## Content loading

Content packages should use relative paths and a versioned manifest. The engine
validates content before a match begins and resolves named actions and effects
into runtime structures. A future editor should own the verbose data so normal
content work remains visual and spreadsheet-like.

## Networking direction

Local play remains the first reliability target. Online play should transmit
inputs rather than continuously streaming visual positions. A networking spike
must measure:

- input delay and jitter under realistic latency;
- deterministic agreement between browsers;
- packet loss and reconnection behaviour;
- match version and content-hash agreement;
- replay generation and result verification.

Peer-to-peer WebRTC can support private casual rooms, but signaling and relay
services still exist. Competition play may require an authoritative service or
validated deterministic replays.

## Testing layers

1. Pure simulation tests for actions, hitboxes, damage, energy, and rounds.
2. Recorded-input tests with expected state hashes.
3. Browser smoke tests for loading, controls, rendering, sound, and resizing.
4. Performance tests for stable 60 Hz simulation under effects-heavy scenes.
5. Two-browser network tests with artificial latency and packet loss.

Every regression should gain the smallest deterministic test that reproduces
it. The same-lane knockback issue found during the first prototype is an example
of the kind of behaviour these tests should protect.
