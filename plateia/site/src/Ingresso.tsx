import type { Compra } from './api';
import { corDoBilheteiro } from './cores';

export function Ingresso({ compra }: { compra: Compra }) {
  if (compra.estado === 'na fila')
    return (
      <p className="recado" role="status">
        <strong>Seu pedido está na fila.</strong> O ingresso aparece aqui assim que um bilheteiro atender.
      </p>
    );

  if (!compra.poltrona)
    return (
      <p className="recado" role="status">
        <strong>Essa poltrona acabou de ser vendida.</strong> Escolha outra no mapa.
      </p>
    );

  return (
    <article className="ingresso" role="status" style={corDoBilheteiro(compra.bilheteiro!)}>
      <div>
        <h2>Orquestra Vaga-Lume</h2>
        <p>Teatro Aurora</p>
        <p>Sábado, às 21h</p>
        <p className="nome">{compra.nome}</p>
        <p>Vendido no guichê {compra.bilheteiro}</p>
      </div>
      <div className="canhoto">
        <span>Poltrona</span>
        <strong>{compra.poltrona}</strong>
      </div>
      <div className="barras" aria-hidden="true">
        {[...compra.id.replaceAll('-', '').slice(1)].map((digito, i) => (
          <i key={i} style={{ flexGrow: 1 + (parseInt(digito, 16) % 4) }} />
        ))}
      </div>
    </article>
  );
}
