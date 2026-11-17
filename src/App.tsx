import { MotionConfig } from 'framer-motion';
import { Leader } from './componentes/Leader';
import { useRota } from './lib/rota';
import { Batalha } from './modos/batalha/Batalha';
import { Diario } from './modos/Diario';
import { Treino } from './modos/Treino';

export function App() {
  const rota = useRota();
  return (
    <MotionConfig reducedMotion="user">
      <Leader />
      {rota.modo === 'diario' && <Diario />}
      {rota.modo === 'treino' && <Treino />}
      {rota.modo === 'batalha' && <Batalha codigo={rota.codigo} />}
    </MotionConfig>
  );
}
