# 3D trial

A side experiment on the `trial/3d` branch: would the game look better in 3D? Nothing here is part of the game.
The "never draw characters in code" rule is about the 2D game; these bodies are free CC0 models
([Quaternius Universal Base Characters](https://quaternius.itch.io/universal-base-characters), see `assets/LICENSE.txt`).

```sh
npm install && npm run build          # writes site/app.js; open site/index.html over any web server
node shots.mjs name 0 0.4 1.2         # screenshots of move 0 at those seconds, into shots/
node shots.mjs name roster
```

| File | Holds |
|---|---|
| `src/moves.js` | Every move: two tracks of poses, the grips that keep hands on the other man, and hit times |
| `src/pose.js` | Posing, keeping feet and backs on the mat, hands that reach a spot on the other body |
| `src/looks.js` | 12 body types, 24 faces, skin, hair and gear. Variety is numbers, not art |
| `src/wrestler.js` | Builds a man from a look |
| `pack.py` | Rebuilds `site/assets.js` from the model download |

The page is published privately at https://claude.ai/artifact/6xKEBzMmYNpqn73MYLkzZY (`index.html`, `app.js`,
`assets.js`). This computer's Chrome has no WebGL, so check it with `shots.mjs` or on a phone.
