// As conversas da página com a API da bilheteria.
const endereco = 'http://localhost:3000';

export type Poltrona = { codigo: string; nome: string | null; bilheteiro: string | null };
export type Bilheteiro = { numero: string; atendidos: number; voltaram: number };
export type Mapa = { poltronas: Poltrona[]; bilheteiros: Bilheteiro[]; origem: Origem; ms: number };
export type Origem = 'Memcached' | 'MySQL';
export type Fila = { esperando: number; bilheteiros: number };
export type Compra = {
  id: string;
  estado: 'na fila' | 'vendida' | 'sem lugar';
  nome?: string;
  poltrona?: string;
  bilheteiro?: string;
};

async function pedir(metodo: string, caminho: string, corpo?: object) {
  const resposta = await fetch(endereco + caminho, {
    method: metodo,
    headers: corpo && { 'Content-Type': 'application/json' },
    body: corpo && JSON.stringify(corpo),
  });
  if (!resposta.ok) throw new Error(`A API respondeu ${resposta.status}`);
  return resposta.status === 204 ? undefined : resposta.json();
}

export const mapa = (): Promise<Mapa> => pedir('GET', '/mapa');
export const fila = (): Promise<Fila> => pedir('GET', '/fila');
export const comprar = (nome: string, poltrona: string): Promise<Compra> =>
  pedir('POST', '/compras', { nome, poltrona });
export const compra = (id: string): Promise<Compra> => pedir('GET', `/compras/${id}`);
export const abrirVendas = () => pedir('POST', '/abertura');
export const novaSessao = () => pedir('DELETE', '/sessao');
