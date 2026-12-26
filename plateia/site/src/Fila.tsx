import { useState } from 'react';
import * as api from './api';

export function Fila({ esperando = 0, aoRecomecar }: { esperando?: number; aoRecomecar: () => Promise<void> }) {
  const [ocupada, setOcupada] = useState(false);

  async function fazer(tarefa: () => Promise<void>) {
    setOcupada(true);
    await tarefa().finally(() => setOcupada(false));
  }

  return (
    <section className="fila">
      <h2>Fila <small>RabbitMQ</small></h2>
      <p><strong>{esperando}</strong> {esperando === 1 ? 'pessoa esperando' : 'pessoas esperando'}</p>
      <div className="botoes">
        <button className="discreto" disabled={ocupada} onClick={() => fazer(aoRecomecar)}>Nova sessão</button>
        <button disabled={ocupada} onClick={() => fazer(api.abrirVendas)}>Chamar 200 pessoas</button>
      </div>
      <div className="pessoas" aria-hidden="true">
        {Array.from({ length: Math.min(esperando, 400) }, (_, i) => <i key={i} />)}
      </div>
    </section>
  );
}
