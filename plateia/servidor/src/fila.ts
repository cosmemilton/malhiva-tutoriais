// A fila de pedidos: o RabbitMQ.
import { Inject, Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import type { AmqpConnectionManager, ChannelWrapper } from 'amqp-connection-manager';
import { lastValueFrom } from 'rxjs';

export type Pedido = { id: string; nome: string; poltrona?: string };

// Vale para quem põe o pedido na fila e para quem tira. "durable" e "persistent" guardam a fila
// no disco: ela continua lá se o RabbitMQ for desligado.
export const fila = {
  urls: ['amqp://rabbitmq'],
  queue: 'compras',
  queueOptions: { durable: true },
  persistent: true,
};

@Injectable()
export class Fila implements OnApplicationBootstrap {
  private canal!: ChannelWrapper;

  constructor(@Inject('RABBITMQ') private readonly rabbitmq: ClientProxy) {}

  async onApplicationBootstrap() {
    await this.rabbitmq.connect();
    this.canal = this.rabbitmq.unwrap<AmqpConnectionManager>().createChannel();
  }

  /** Termina quando o RabbitMQ confirma que guardou o pedido. */
  entrar(pedido: Pedido) {
    return lastValueFrom(this.rabbitmq.emit('compra', pedido), { defaultValue: undefined });
  }

  async situacao() {
    const { messageCount, consumerCount } = await this.canal.checkQueue(fila.queue);
    return { esperando: messageCount, bilheteiros: consumerCount };
  }

  esvaziar() {
    return this.canal.purgeQueue(fila.queue);
  }
}
