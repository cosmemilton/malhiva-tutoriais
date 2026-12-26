// Liga um bilheteiro. É o mesmo projeto da API, mas em vez de abrir uma porta ele escuta a fila.
import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { type MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AtendimentoController } from './atendimento.controller.js';
import { fila } from './fila.js';
import { Livro } from './livro.js';

@Module({ controllers: [AtendimentoController], providers: [Livro] })
class Bilheteiro {}

const bilheteiro = await NestFactory.createMicroservice<MicroserviceOptions>(Bilheteiro, {
  transport: Transport.RMQ,
  options: {
    ...fila,
    noAck: false, // o pedido fica na fila até o bilheteiro confirmar que terminou
    prefetchCount: 1, // um pedido por vez
    gracefulShutdown: true, // se mandarem parar, termina a venda antes de sair
  },
});
bilheteiro.enableShutdownHooks();
await bilheteiro.listen();
