// O telão da bilheteria, que mostra o mapa das poltronas: o Memcached.
import { setTimeout as esperar } from 'node:timers/promises';
import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { Memcache } from 'memcache';

/** O telão é só um atalho. Se ele cair ou demorar, a bilheteria segue sem ele, direto pelo livro. */
const semTravar = <T>(pedido: Promise<T>) =>
  Promise.race([pedido, esperar(100, undefined)]).catch(() => undefined);

@Injectable()
export class Telao implements OnApplicationShutdown {
  private readonly memcached = new Memcache({ nodes: ['memcached:11211'] });

  /**
   * Mostra o que está no telão. Se ele está vazio, consulta o livro e deixa a resposta no telão por
   * um segundo. Assim, com muita gente olhando o mapa, quase ninguém chega até o MySQL.
   */
  async mostrar<T extends object>(nome: string, consultarLivro: () => Promise<T>) {
    const inicio = performance.now();
    const noTelao = await semTravar(this.memcached.get(nome));
    const conteudo: T = noTelao ? JSON.parse(noTelao) : await consultarLivro();
    const ms = Math.round((performance.now() - inicio) * 10) / 10;
    if (!noTelao) await semTravar(this.memcached.set(nome, JSON.stringify(conteudo), 1));
    return { ...conteudo, origem: noTelao ? 'Memcached' : 'MySQL', ms };
  }

  async apagar(nome: string) {
    await semTravar(this.memcached.delete(nome));
  }

  async onApplicationShutdown() {
    await semTravar(this.memcached.disconnect());
  }
}
