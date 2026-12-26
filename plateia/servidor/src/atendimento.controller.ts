import { lookup, resolvePtr } from 'node:dns/promises';
import { hostname } from 'node:os';
import { setTimeout as esperar } from 'node:timers/promises';
import { Controller, type OnModuleInit } from '@nestjs/common';
import { Ctx, EventPattern, Payload, type RmqContext } from '@nestjs/microservices';
import type { Pedido } from './fila.js';
import { Livro } from './livro.js';

@Controller()
export class AtendimentoController implements OnModuleInit {
  private numero = '';

  constructor(private readonly livro: Livro) {}

  /** Pergunta ao Docker o nome deste contêiner: plateia-bilheteiro-2 é o bilheteiro 2. */
  async onModuleInit() {
    const { address } = await lookup(hostname());
    const aoContrario = address.split('.').reverse().join('.');
    const [nome = ''] = await resolvePtr(`${aoContrario}.in-addr.arpa`).catch(() => []);
    this.numero = /-(\d+)\./.exec(nome)?.[1] ?? hostname().slice(0, 4);
  }

  @EventPattern('compra')
  async atender(@Payload() pedido: Pedido, @Ctx() contexto: RmqContext) {
    const mensagem = contexto.getMessage();
    const fila = contexto.getChannelRef();
    try {
      await esperar(400 + Math.random() * 200); // conferindo o pagamento
      await this.livro.vender(pedido, this.numero, mensagem.fields.redelivered);
      fila.ack(mensagem); // só agora o pedido sai da fila
    } catch (erro) {
      console.error('Não consegui vender. O pedido volta para a fila.', erro);
      await esperar(1000);
      fila.nack(mensagem);
    }
  }
}
