import type { SceneProvider, SceneRef } from './SceneProvider';
import { provedorQuadros } from './quadros';
import { provedorSimulado } from './simulada';
import { provedorYouTube } from './youtube';

/** Provedores disponíveis. Para uma nova fonte de cenas, registre aqui. */
const provedores: Record<SceneRef['provider'], SceneProvider> = {
  quadros: provedorQuadros,
  youtube: provedorYouTube,
  simulada: provedorSimulado,
};

export function provedorDe(ref: SceneRef): SceneProvider {
  return provedores[ref.provider];
}
