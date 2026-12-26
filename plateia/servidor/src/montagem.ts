// Roda uma vez, antes de a bilheteria abrir: cria as tabelas, coloca as 120 poltronas e termina.
import { createConnection } from 'mysql2/promise';
import { banco } from './livro.js';

// Quantas poltronas tem cada fila. A fila A é a mais perto do palco.
const filas = { A: 10, B: 11, C: 12, D: 13, E: 14, F: 14, G: 15, H: 15, I: 16 };

// Da melhor para a pior: quanto mais perto do meio da fila D, melhor a vista.
const poltronas = Object.entries(filas)
  .flatMap(([fila, lugares], linha) =>
    Array.from({ length: lugares }, (_, i) => ({
      codigo: fila + (i + 1),
      distancia: Math.hypot(linha - 3, (i - (lugares - 1) / 2) / 1.4),
    })),
  )
  .sort((a, b) => a.distancia - b.distancia);

const livro = await createConnection(banco);

await livro.query(`
  CREATE TABLE IF NOT EXISTS compras (
    id CHAR(36) PRIMARY KEY,
    nome VARCHAR(40) NOT NULL,
    bilheteiro VARCHAR(12) NOT NULL,
    voltou BOOLEAN NOT NULL,
    atendida_em TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
  )`);

// Uma linha por poltrona, com espaço para uma compra só. E cada compra cabe em uma poltrona só.
await livro.query(`
  CREATE TABLE IF NOT EXISTS poltronas (
    ordem SMALLINT PRIMARY KEY,
    codigo VARCHAR(3) NOT NULL UNIQUE,
    compra_id CHAR(36) UNIQUE,
    FOREIGN KEY (compra_id) REFERENCES compras (id)
  )`);

await livro.query('INSERT IGNORE INTO poltronas (ordem, codigo) VALUES ?', [
  poltronas.map(({ codigo }, i) => [i + 1, codigo]),
]);

await livro.end();
console.log(`Plateia montada: ${poltronas.length} poltronas.`);
