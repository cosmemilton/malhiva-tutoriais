import { useEffect, useState } from 'react';
import * as api from './api';
import { Bastidores, type Leitura } from './Bastidores';
import { Bilheteria } from './Bilheteria';
import { Fila } from './Fila';
import { Plateia } from './Plateia';

export function Pagina() {
  const [mapa, setMapa] = useState<api.Mapa>();
  const [fila, setFila] = useState<api.Fila>();
  const [leituras, setLeituras] = useState<Leitura[]>([]);
  const [fechada, setFechada] = useState(false);
  const [escolhida, setEscolhida] = useState<string>();
  const [sessao, setSessao] = useState(1);

  // Olha o mapa e a fila três vezes por segundo.
  useEffect(() => {
    const relogio = setInterval(async () => {
      try {
        const [mapa, fila] = await Promise.all([api.mapa(), api.fila()]);
        setMapa(mapa);
        setFila(fila);
        setLeituras((antes) => [...antes, { origem: mapa.origem, ms: mapa.ms }].slice(-40));
        setFechada(false);
      } catch {
        setFechada(true);
      }
    }, 333);
    return () => clearInterval(relogio);
  }, []);

  const poltronas = mapa?.poltronas ?? [];
  const aindaLivre = poltronas.some(({ codigo, nome }) => codigo === escolhida && !nome);

  async function novaSessao() {
    await api.novaSessao();
    setEscolhida(undefined);
    setSessao(sessao + 1);
  }

  return (
    <main>
      <Bilheteria
        key={sessao}
        poltrona={aindaLivre ? escolhida : undefined}
        lotada={poltronas.length > 0 && poltronas.every(({ nome }) => nome)}
      />
      <Plateia poltronas={poltronas} escolhida={escolhida} aoEscolher={setEscolhida} />
      <Fila esperando={fila?.esperando} aoRecomecar={novaSessao} />
      <Bastidores mapa={mapa} atendendo={fila?.bilheteiros} leituras={leituras} />
      {fechada && (
        <p className="aviso" role="alert">
          A API não respondeu. Veja no Docker Desktop se todos os contêineres estão no ar.
        </p>
      )}
    </main>
  );
}
