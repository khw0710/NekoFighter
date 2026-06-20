# Proposed content format

Status: design proposal; the current prototype still draws its placeholder
fighters and stage directly in `game.js`.

The goal of this format is to let an artist or game designer add content
without changing engine code.

## Suggested layout

```text
content/
  manifest.json
  characters/
    kowloon-claw/
      character.json
      sprites.webp
      portrait.webp
      audio/
  stages/
    victoria-harbour/
      stage.json
      background.webp
      foreground.webp
      audio/
```

`manifest.json` lists available characters, stages, shared effects, and the
content-format version. Paths remain relative so the same package works online
and offline.

## Character definition

Each character should declare:

- stable ID, display name, author, licence, and format version;
- sprite-sheet paths and frame rectangles;
- movement speed and optional character-specific movement properties;
- named animation clips with frame durations;
- named actions such as idle, walk, scratch, guard, hurt, and knockout;
- hurtboxes and hitboxes attached to individual action frames;
- damage, knockback, recovery, energy cost, and cooldown values;
- input commands that activate actions;
- projectiles or temporary objects spawned by an action;
- sound and visual-effect event names.

Illustrative shape—not a final schema:

```json
{
  "formatVersion": 1,
  "id": "kowloon-claw",
  "name": "Kowloon Claw",
  "movement": { "horizontal": 205, "depth": 132 },
  "actions": {
    "scratch": {
      "animation": "scratch",
      "durationMs": 360,
      "activeMs": [115, 255],
      "damage": 9,
      "energyCost": 0
    }
  }
}
```

## Stage definition

Each stage should declare:

- stable ID, display name, location credit, author, and licence;
- logical arena bounds and depth-lane bounds;
- layered background, gameplay-floor, foreground, and optional weather art;
- layer position, scale, parallax factor, and draw order;
- ambient loop and optional music;
- optional non-gameplay landmarks and animation cues.

Stage art should be an original interpretation of a Hong Kong location, not a
trace or redistribution of a copyrighted photograph.

## Asset conventions

- Keep lossless master artwork outside runtime bundles when it is very large.
- Export runtime art as transparent WebP or PNG.
- Store audio masters as WAV and export browser-ready compressed versions.
- Use lowercase, hyphenated IDs and paths.
- Record authorship and licence metadata beside every imported asset.
- Do not encode collision behaviour only in pixels; keep gameplay geometry in
  inspectable data.

## Validation

A future content builder should reject duplicate IDs, missing files, invalid
frame rectangles, negative durations, malformed hitboxes, and unknown action
references. It should also render visual overlays for hurtboxes, hitboxes, and
stage bounds before producing a playable build.
