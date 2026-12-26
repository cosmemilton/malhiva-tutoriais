import type * as api from './api';
import { corDoBilheteiro } from './cores';

export type Leitura = { origem: api.Origem; ms: number };

const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const soma = (numeros: number[]) => numeros.reduce((total, numero) => total + numero, 0);

export function Bastidores(props: { mapa?: api.Mapa; atendendo?: number; leituras: Leitura[] }) {
  const { mapa, atendendo = 0, leituras } = props;
  const bilheteiros = mapa?.bilheteiros ?? [];
  const vendidas = mapa?.poltronas.filter(({ nome }) => nome).length ?? 0;
  const maisLenta = Math.max(...leituras.map(({ ms }) => ms));

  return (
    <aside className="bastidores">
      <section>
        <h2>Bilheteiros <small>NestJS</small></h2>
        <dl>
          <dt>Atendendo agora</dt><dd>{atendendo}</dd>
          {bilheteiros.map(({ numero, atendidos }) => [
            <dt key={numero} className="cor" style={corDoBilheteiro(numero)}>Bilheteiro {numero}</dt>,
            <dd key={`${numero} atendeu`}>{atendidos}</dd>,
          ])}
        </dl>
      </section>

      <section>
        <h2>Livro <small>MySQL</small></h2>
        <dl>
          <dt>Poltronas vendidas</dt><dd>{vendidas}</dd>
          <dt>Pessoas sem lugar</dt><dd>{soma(bilheteiros.map(({ atendidos }) => atendidos)) - vendidas}</dd>
          <dt>Voltaram para a fila</dt><dd>{soma(bilheteiros.map(({ voltaram }) => voltaram))}</dd>
        </dl>
      </section>

      <section>
        <h2>Telão <small>Memcached</small></h2>
        <p>De onde o mapa veio nas últimas {leituras.length} consultas</p>
        <div className="leituras" aria-hidden="true">
          {leituras.map(({ origem, ms }, i) => (
            <i key={i} className={origem} style={{ height: `${(ms / maisLenta) * 100}%` }} />
          ))}
        </div>
        <dl>
          {(['Memcached', 'MySQL'] as const).map((origem) => {
            const tempos = leituras.filter((leitura) => leitura.origem === origem).map(({ ms }) => ms);
            return [
              <dt key="origem" className={`cor ${origem}`}>{tempos.length} do {origem}</dt>,
              <dd key="tempo">{tempos.length > 0 && `${decimal.format(soma(tempos) / tempos.length)} ms`}</dd>,
            ];
          })}
        </dl>
      </section>
    </aside>
  );
}
