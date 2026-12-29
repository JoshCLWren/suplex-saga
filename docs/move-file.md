# Move files: how to read, fix and make a wrestling move

Everything you need to write a move is here and in `moves/move.schema.json`. `moves/body_slam.json` is a worked
example with a hit, a miss and a block.

**Status:** format 1. The game does not play these files yet (#617, #618), so a new move has not been seen on
screen until then. Until then "correct" means the checker passes.

## Start here

1. Copy the move closest to what you want to `moves/<id>.json`. Set `id` to the file name.
2. Change the key poses.
3. Run `pnpm move:check moves/<id>.json` and fix every line it prints.
4. Keep `status` as `draft`. It becomes `ready` once someone has watched it.

## What is in a file

| Field           | What it is                                                                      |
| --------------- | ------------------------------------------------------------------------------- |
| `id`, `name`    | File name, and what the player sees                                             |
| `category`      | Menu group                                                                      |
| `status`        | `draft` is hidden from matches                                                  |
| `rules`         | Cost, when it is allowed, damage, where it leaves the defender                  |
| `results`       | What plays for `hit`, `miss` and `blocked`: key poses, the impact pose, weapons |
| `sizeOverrides` | Changes for particular sizes, such as a small man lifting a huge one            |

Every field is always written. Nothing is carried over from an earlier pose, so any pose can be read on its own.

## Space

The move is written once, from the attacker's side. The game mirrors it.

- `forward`: from the attacker towards the defender, in metres. 0 is midway between them at the start.
- `up`: metres above the mat.
- `right`: to the attacker's right as the move starts.

Usual start: attacker hips `forward -0.35, up 0.95, facing 0`; defender hips `forward 0.35, up 0.95, facing 180`.
A man facing back has his right on your negative `right`, so his left foot is at `right +0.18`.

## A man in a pose

- `hips`: where the middle of him is. About `up 0.95` standing, `0.65` crouched, `0.12` lying.
- `facing`: the way his front points, turned about the vertical.
- `pitch`: the whole body tipping towards his own front. `0` upright, `90` face down, `180` upside down, `270` flat on
  his back. Angles are travelled as written: `0` to `270` goes through upside down, `0` to `-90` falls straight back.
- `roll`: tipping to his own right.
- `chest.bend` folds at the waist, `chest.side` leans, `chest.twist` turns the shoulders.
- `head.nod` puts the chin down; `head.turn` looks right.
- `leftHand`, `rightHand`: `shape` (`open`, `fist`, `grip`), a `target`, and `elbow` (a direction, or `null`).
- `leftFoot`, `rightFoot`: a `target` and `knee` (a direction, or `null`).

Elbows and knees are worked out for you. State them only when they bend the wrong way.

### Targets

| `kind`    | Means                                 | Example                                                     |
| --------- | ------------------------------------- | ----------------------------------------------------------- |
| `relaxed` | Hangs or stands naturally             | `{"kind": "relaxed"}`                                       |
| `space`   | A place in the ring                   | `{"kind": "space", "forward": 0.4, "up": 0, "right": 0.2}`  |
| `body`    | On a part of a man, whatever his size | `{"kind": "body", "who": "defender", "part": "left_thigh"}` |
| `ring`    | On a rope, post or turnbuckle         | `{"kind": "ring", "part": "near_rope"}`                     |

Prefer `body` for every grip and strike. It is what makes one move fit big and small men.
To keep a foot planted, give it the same `space` target in both poses.

## Time

`seconds` counts from the start of the move and the first pose is at 0. `ease` says how the men arrive at that pose:
`smooth` (default choice), `steady`, `speed_up` (falls, blows), `slow_down` (lifts, landings), `snap` (no travel).

## Fixing a move

| Complaint                  | Change                                                                           |
| -------------------------- | -------------------------------------------------------------------------------- |
| Too slow or floaty         | Bring `seconds` closer around the impact; use `speed_up` into it                 |
| No weight to a lift        | Add a `load` pose: hips low, chest bent, before the lift, and give the lift time |
| Passes through the other   | Move `hips` apart, or raise the carried man at the pose where it happens         |
| Hands miss                 | Use a `body` target                                                              |
| A limb twists              | Set that `elbow` or `knee` direction                                             |
| Feet slide                 | Same `space` target in both poses                                                |
| Snaps through a wrong turn | Check `facing` and `pitch`: angles go the long way if you write them that way    |

## Sizes

One file should fit everyone. Add to `sizeOverrides` only for a pairing that looks wrong: name the `result`, `pose`
and `who`, the `attackerSize` and `defenderSize` (`small`, `medium`, `huge`), and give that man in full.
