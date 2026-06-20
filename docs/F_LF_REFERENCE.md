# F.LF reference notes

This document records architectural lessons learned from studying F.LF without
making it a dependency of NekoFighter.

## Sources

- [F.LF repository](https://github.com/Project-F/F.LF)
- [LF2_19 content repository](https://github.com/Project-F/LF2_19)
- [Project overview](https://project-f.github.io/F.LF/docs/project.html)
- [HTML5 and offline design](https://project-f.github.io/F.LF/docs/HTML5.html)
- [Content-package design](https://project-f.github.io/F.LF/docs/package.html)
- [Character data reference](https://project-f.github.io/F.LF/docs/character.html)
- [Unit-test approach](https://project-f.github.io/F.LF/docs/unit_test_suite.html)

## Lessons to retain

### Separate engine and content

F.LF keeps game functionality separate from characters, backgrounds, audio,
and other content. NekoFighter should follow the same boundary: engine code
must be able to load a new original cat or Hong Kong stage without requiring a
custom engine fork.

### Describe fighters with data

A fighter can be modelled as animation frames plus declarative properties:
timing, transitions, velocity, energy cost, hurtboxes, hitboxes, effects, and
spawned objects. This lets artists and designers tune gameplay through a
content tool instead of editing simulation code.

### Use a fixed simulation clock

Combat should advance at a fixed 60 Hz, independent of rendering speed. Fixed
steps make collisions repeatable and create a foundation for input replay,
state hashes, debugging, and online synchronization. The current prototype
already uses this approach.

### Test inputs and outcomes

F.LF's test approach simulates controller input and checks expected state. The
NekoFighter smoke test follows the same broad principle: it supplies movement
and attack inputs, then checks damage, guarding, projectiles, pausing, rounds,
and match completion.

### Keep offline distribution viable

Static files and relative asset paths allow a build to run without an installer
or application server. Network play should be an optional layer rather than a
requirement for loading the game.

### Treat networking as its own system

F.LF explored WebSocket and peer-to-peer WebRTC networking. Those experiments
show that transport is only one part of online combat. NekoFighter will also
need deterministic inputs, delay or rollback policy, desync detection,
reconnection behaviour, and eventually match validation.

## What not to inherit

- Legacy module and browser assumptions should not constrain a new codebase.
- Experimental networking should not be treated as competition-ready netcode.
- Original LF2 content, converted LF2_19 assets, names, and interface elements
  must not enter this repository.
- F.LF source code must not be copied into this MIT-licensed project. Adopting
  GPL-covered code would require a deliberate licensing decision and review.

## Provenance rule

Use these projects to understand concepts and trade-offs. Implement those
concepts independently, document important decisions, and keep all shipped art,
sound, writing, and code original or appropriately licensed.
