import { type SubmitEvent, useEffect, useState } from 'react';
import * as api from './api';
import { Ingresso } from './Ingresso';

export function Bilheteria({ poltrona, lotada }: { poltrona?: string; lotada: boolean }) {
  const [nome, setNome] = useState('');
  const [compra, setCompra] = useState<api.Compra>();
  const naFila = compra?.estado === 'na fila';

  async function comprar(evento: SubmitEvent) {
    evento.preventDefault();
    if (poltrona) setCompra(await api.comprar(nome, poltrona));
  }

  // Enquanto o pedido está na fila, pergunta à API se algum bilheteiro já atendeu.
  useEffect(() => {
    if (!naFila) return;
    const relogio = setInterval(async () => setCompra(await api.compra(compra.id)), 300);
    return () => clearInterval(relogio);
  }, [naFila, compra?.id]);

  return (
    <section className="bilheteria">
      <header>
        <p>Teatro Aurora apresenta</p>
        <h1>Orquestra <span>Vaga-Lume</span></h1>
        <p>Sábado, às 21h</p>
      </header>
      <form onSubmit={comprar}>
        <label htmlFor="nome">Seu nome</label>
        <input
          id="nome"
          value={nome}
          onChange={(evento) => setNome(evento.target.value)}
          maxLength={40}
          autoComplete="off"
          required
        />
        <button disabled={!poltrona || naFila}>
          {lotada ? 'Ingressos esgotados' : poltrona ? `Comprar a poltrona ${poltrona}` : 'Escolha uma poltrona no mapa'}
        </button>
      </form>
      {compra && <Ingresso compra={compra} />}
    </section>
  );
}
