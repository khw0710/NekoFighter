# NekoFighter prototype

A dependency-free, offline-capable browser brawler proof of concept. It validates the smallest useful slice of the proposed game:

- two-player local PvP;
- cat fighters with movement, scratch attacks, guarding and a yarn projectile;
- round and match flow;
- a stylized Victoria Harbour placeholder stage;
- generated placeholder sound;
- no external assets, packages, server or network connection.

## Run

Open `index.html` directly in a modern browser. For local development, a static server is also convenient:

```sh
python3 -m http.server 4173
```

Then open <http://127.0.0.1:4173>.

Run the deterministic gameplay smoke test with:

```sh
node tests/smoke.js
```

## Controls

| Player | Move | Scratch | Yarn projectile | Guard |
| --- | --- | --- | --- | --- |
| Kowloon Claw | W A S D | F | G | H |
| Harbour Paw | Arrow keys | J | K | L |

Press `Esc` to pause and `R` to restart the match.

## Prototype boundary

This is intentionally a local PvP vertical slice. It does not yet include online networking, gamepads, external art loading, AI, mobile touch controls or an art authoring pipeline. The placeholder illustration is drawn in Canvas code so the build remains original and self-contained.

## Project documentation

- [Architecture and technical direction](docs/ARCHITECTURE.md)
- [Proposed artist-friendly content format](docs/CONTENT_FORMAT.md)
- [Lessons retained from studying F.LF](docs/F_LF_REFERENCE.md)
- [Third-party notices and provenance policy](THIRD_PARTY_NOTICES.md)

## Licence

NekoFighter code and original project documentation are available under the
[MIT License](LICENSE). No Little Fighter, F.LF, or LF2_19 program code or game
assets are included.
