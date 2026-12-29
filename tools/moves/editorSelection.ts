/** A ticket expires as soon as an editor open or a newer picker request starts. */
export function selectionGate() {
  let generation = 0;
  return {
    start() {
      const current = ++generation;
      return () => current === generation;
    },
  };
}
