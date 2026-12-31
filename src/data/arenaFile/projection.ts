import type { Arena } from './arena';

/** The shared projection solver is pure so profiles can be checked before the ring loads. */
export function solveProjection(view: Arena['view'], matDistance: number) {
  const pxPerMetre = (view.width * view.matWidth) / (view.matHalf * 2);
  // Perspective foreshortening makes all four sides visible while the logical gameplay mat stays
  // exactly where it was. Solve for the camera elevation/aim from the two logical depth anchors.
  const nearY = (view.matCentreY + view.matDepth / 2 - 0.5) * view.height;
  const farY = (view.matCentreY - view.matDepth / 2 - 0.5) * view.height;
  let slant = 0;
  for (let i = 0; i < 8; i++)
    slant =
      (nearY - farY) / (2 * view.matHalf * pxPerMetre) -
      ((nearY + farY) * Math.sqrt(1 - slant * slant)) / (2 * pxPerMetre * matDistance);
  const cameraElevation = Math.asin(slant);
  const aim =
    (nearY + farY) / (2 * pxPerMetre) +
    ((farY - nearY) * Math.cos(cameraElevation) * (view.matHalf / 2)) / (pxPerMetre * matDistance);
  const cameraTargetY = aim / Math.cos(cameraElevation);
  const cameraDistance = matDistance - cameraTargetY * Math.sin(cameraElevation);
  const cameraFov = (2 * Math.atan(view.height / (2 * pxPerMetre * matDistance)) * 180) / Math.PI;

  return { pxPerMetre, cameraElevation, cameraTargetY, cameraDistance, cameraFov, aim };
}
