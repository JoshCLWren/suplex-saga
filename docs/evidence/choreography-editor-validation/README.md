# Third choreography tooling batch acceptance

Exact reviewed sources: #886 32eef53e (Astra, independently Sol reviewed
8268258556), #887 fa695d35 (Terra, independently Astra reviewed 8268292577),
#889 38756225 (Sol, independently Astra reviewed 6579805799). The base is
deployed main f139f87a. All 95 existing move JSON files are unchanged.

Combined TypeScript, Oxlint, file-size guard, 229 Vitest suites (1,304 tests),
asset build and production game bundle byte comparison passed. Offline frozen
lock validation passed; the original reviewed lockfile bytes are retained
rather than pnpm 11's normalized metadata. The BVH dependency is development
only. There is no new browser game dependency.

The 6,343,860-byte production game bundle SHA256 matches the verified
deployment source build exactly. Prior full legal 390×844 game match:
14-action natural Fisherman Buster/pin win, actual Kojiro/Tane/Darius, 514
render samples, scale residual 1.42e-14, exact Continue reload, no HTTP,
page or audio errors. See [existing match evidence](../choreography-integration/README.md).
This batch does not claim another game playtest or movement approval; it
reuses same-runtime evidence on verified unchanged game bytes and moves.

Actual combined phone editor (390×844, touch) loads tree and external library,
changes inherited pitch from 0 to 5.274725°, preserves other outcomes and the
library exactly, resets, saves source, rejects a competing newer source
revision, preserves the active flat move, reopens source after reload and exports
source/library separately. No page or HTTP errors. The source panel screenshot
is a real editor view, not physical or aesthetic acceptance of the move.

See [browser receipt](browser.json), [bundle and checks](bundle.json),
[source preview](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/choreography-editor-validation/source-preview.png). Mesh diagnostics remain bounded sampled
evidence, never universal correctness proof; source scalar controls are opt-in
and do not rewrite an external library or automatically map arbitrary canvas
drags into inherited source.
