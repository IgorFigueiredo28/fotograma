import type { SceneProvider, SceneRef } from './SceneProvider';
import { provedorSimulado } from './simulada';
import { provedorYouTube } from './youtube';

/** Provedores disponíveis. Para uma nova fonte de cenas, registre aqui. */
const provedores: Record<SceneRef['provider'], SceneProvider> = {
  youtube: provedorYouTube,
  simulada: provedorSimulado,
};

export function provedorDe(ref: SceneRef): SceneProvider {
  return provedores[ref.provider];
}
