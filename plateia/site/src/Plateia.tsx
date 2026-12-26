import type { CSSProperties } from 'react';
import type { Poltrona } from './api';
import { corDoBilheteiro } from './cores';

// O mapa tem 100 de largura por 78 de altura. Cada fila é um arco em volta do palco.
const altura = 78;
const faixasDoSol = [18.5, 15, 11.5, 8, 4.5];

/** Onde fica uma poltrona: a fila (0 é a A) e a distância até o meio da fila. */
function lugar(fila: number, distancia: number): CSSProperties {
  const raio = 47 + fila * 5.4;
  const angulo = (distancia * 5.7) / raio;
  return {
    left: `${50 + raio * Math.sin(angulo)}%`,
    top: `${((raio * Math.cos(angulo) - 17) / altura) * 100}%`,
    rotate: `${-angulo}rad`,
  };
}

type Props = { poltronas: Poltrona[]; escolhida?: string; aoEscolher: (codigo: string) => void };

export function Plateia({ poltronas, escolhida, aoEscolher }: Props) {
  const vendidas = poltronas.filter(({ nome }) => nome).length;
  const filas = Map.groupBy(poltronas, ({ codigo }) => codigo[0]);

  return (
    <section className="plateia" aria-label="Mapa de poltronas">
      <svg viewBox={`0 0 100 ${altura}`} aria-hidden="true">
        {/* O palco é um sol nascendo. A cada quinto da casa vendido, mais uma faixa acende. */}
        {faixasDoSol.map((raio, i) => (
          <path
            key={raio}
            className={vendidas > 0 && vendidas / poltronas.length >= (4 - i) / 4 ? 'acesa' : ''}
            d={`M${50 - raio} 22a${raio} ${raio} 0 0 1 ${raio * 2} 0z`}
          />
        ))}
        <text x="50" y="25.6">{vendidas > 0 && vendidas === poltronas.length ? 'casa cheia' : 'palco'}</text>
      </svg>
      {[...filas].map(([letra, daFila]) => {
        const fila = letra.charCodeAt(0) - 65;
        const meio = (daFila.length + 1) / 2;
        return (
          <div key={letra} role="group" aria-label={`Fila ${letra}`}>
            <b style={lugar(fila, -meio)}>{letra}</b>
            <b style={lugar(fila, meio)}>{letra}</b>
            {daFila.map(({ codigo, nome, bilheteiro }) => {
              const numero = Number(codigo.slice(1));
              return (
                <button
                  key={codigo}
                  className={nome ? 'vendida' : ''}
                  style={{
                    ...lugar(fila, numero - meio),
                    ...(bilheteiro && corDoBilheteiro(bilheteiro)),
                    animationDelay: `${(numero * 37 + fila * 53) % 330}ms`,
                  }}
                  disabled={!!nome}
                  aria-pressed={codigo === escolhida}
                  aria-label={`Poltrona ${codigo}, ${nome ? 'vendida' : 'livre'}`}
                  title={nome ? `${codigo}\n${nome}\nBilheteiro ${bilheteiro}` : codigo}
                  onClick={() => aoEscolher(codigo)}
                />
              );
            })}
          </div>
        );
      })}
    </section>
  );
}
