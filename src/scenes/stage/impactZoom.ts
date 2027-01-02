import { damageImpact } from '../../systems/impact';
import type { Running } from './nativeRun';

// Camera-only emphasis. A full-strength slam may ask for at most a ten-percent
// global push; the existing full-pair and HUD fit can reduce this to zero.
const MAX_SLAM_ZOOM = 0.1;
type ImpactZoomState = Partial<Pick<Running, 'clip' | 'impact' | 'landed' | 'dive'>> & {
  scene?: { file?: { impact?: number; sound?: string } };
  o: Partial<Pick<Running['o'], 'outcome' | 'impactDamage' | 'reduceImpactMotion' | 'keep'>>;
};

/** Uses the existing authored cue and actual damage; no independent clock or pose
 * displacement. Freeze retains the contact sample; reaction decays back to baseline.
 * Never reuse a hold/release cue, change a dive's carefully fitted shot or zoom a miss.
 */
export function nativeImpactZoom(m: ImpactZoomState): number {
  if (
    !m.landed ||
    m.o.outcome !== 'land' ||
    m.o.keep ||
    m.dive ||
    m.scene?.file?.sound !== 'slam' ||
    m.scene.file.impact === undefined ||
    m.clip === undefined ||
    m.impact === undefined ||
    m.clip < m.impact ||
    m.o.impactDamage === undefined
  )
    return 0;
  const effect = damageImpact('slam', m.o.impactDamage, m.o.reduceImpactMotion);
  if (!effect.emphasis || !effect.shakeMs) return 0;
  // The same damage-scaled reaction interval already used by the camera shake.
  // The smooth pulse decreases as authored playback resumes, not wall-clock time.
  const share = Math.max(0, 1 - (m.clip - m.impact) / effect.shakeMs);
  return MAX_SLAM_ZOOM * effect.emphasis ** 2 * share ** 2;
}
