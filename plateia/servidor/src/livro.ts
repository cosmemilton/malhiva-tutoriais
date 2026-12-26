// O livro oficial da bilheteria: o MySQL.
import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { createPool, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import type { Pedido } from './fila.js';

export const banco = {
  host: 'mysql',
  user: 'root',
  password: process.env.MYSQL_PWD,
  database: 'app',
  // O MySQL 8 entrega a chave que protege a senha. Aqui ela só passa pela rede interna do projeto.
  allowPublicKeyRetrieval: true,
};

@Injectable()
export class Livro implements OnApplicationShutdown {
  private readonly banco = createPool(banco);

  /** Vende uma poltrona. Ou tudo fica anotado, ou nada: é o que a transação garante. */
  async vender(pedido: Pedido, bilheteiro: string, voltou: boolean) {
    const livro = await this.banco.getConnection();
    try {
      await livro.beginTransaction();
      const [anotado] = await livro.execute<ResultSetHeader>(
        'INSERT IGNORE INTO compras (id, nome, bilheteiro, voltou) VALUES (?, ?, ?, ?)',
        [pedido.id, pedido.nome, bilheteiro, voltou],
      );
      // Zero linhas: outro bilheteiro já atendeu este pedido. Não vende de novo.
      if (anotado.affectedRows) {
        // Marca a poltrona escolhida ou, para quem aceita qualquer uma, a melhor que estiver livre.
        await livro.execute(
          `UPDATE poltronas SET compra_id = ? WHERE compra_id IS NULL
           ${pedido.poltrona ? 'AND codigo = ?' : ''} ORDER BY ordem LIMIT 1`,
          pedido.poltrona ? [pedido.id, pedido.poltrona] : [pedido.id],
        );
      }
      await livro.commit();
    } catch (erro) {
      await livro.rollback();
      throw erro;
    } finally {
      livro.release();
    }
  }

  /** Como ficou uma compra. Sem poltrona, a pessoa foi atendida, mas não havia lugar. */
  async compra(id: string) {
    const [linhas] = await this.banco.execute<RowDataPacket[]>(
      `SELECT c.id, c.nome, c.bilheteiro, p.codigo AS poltrona
         FROM compras c LEFT JOIN poltronas p ON p.compra_id = c.id WHERE c.id = ?`,
      [id],
    );
    return linhas[0];
  }

  /** O mapa inteiro: as 120 poltronas e quanto cada bilheteiro atendeu. */
  async mapa() {
    const [poltronas] = await this.banco.query<RowDataPacket[]>(
      `SELECT p.codigo, c.nome, c.bilheteiro
         FROM poltronas p LEFT JOIN compras c ON c.id = p.compra_id ORDER BY p.ordem`,
    );
    const [bilheteiros] = await this.banco.query<RowDataPacket[]>(
      `SELECT bilheteiro AS numero, COUNT(*) AS atendidos, CAST(SUM(voltou) AS SIGNED) AS voltaram
         FROM compras GROUP BY bilheteiro ORDER BY bilheteiro`,
    );
    return { poltronas, bilheteiros };
  }

  /** Nova sessão: todas as poltronas voltam a ficar livres. */
  async recomecar() {
    await this.banco.query('UPDATE poltronas SET compra_id = NULL');
    await this.banco.query('DELETE FROM compras');
  }

  /** Fecha por último, depois que o atendimento em andamento termina. */
  onApplicationShutdown() {
    return this.banco.end();
  }
}
