# Paint buckets and 12 pictures

**Date:** 2026-12-01 · **Phase:** 2 — arcade experience (Batch A)

## What's new
- **12 pictures to choose from.** Tier 1 (Beginner): Smiley Face, Heart, Star, Circle,
  Lightning Bolt, Triangle. Tier 2 (Easy): Christmas Tree, Snowman, Mushroom, Flower,
  Ice Cream Cone, Umbrella.
- **Paint buckets.** Multi-colour pictures have a bucket for each colour around the edge of
  the snow. Ski through one and your skis switch colour instantly, with a splash. Jump over a
  bucket to skip it.
- **Eraser station.** Every picture has a pink-and-blue eraser. Ski through it and your skis
  wipe paint away, which is handy for fixing a wobble. Grab a bucket to paint again.
- **Picture menu.** Pressing Enter on the title now opens a picture list with a preview,
  difficulty, colours, time limit and your best time.

## How we know every picture is winnable
An autopilot plans a route for any picture: it paints each colour in turn, skis to the buckets
in between, brakes for sharp corners, then goes back to touch up anything it missed. Every
picture has to reach 90% within its time limit in the automated tests.

That testing changed some designs:
- The snowman lost its two buttons; too many tiny dots made it miserable.
- The ice cream scoop no longer touches the cone, because overlapping colours count as
  mistakes.
- Tier 2 pictures got a slightly wider "forgiveness" band around their lines.

## Next
The real title screen, built from the master reference.
