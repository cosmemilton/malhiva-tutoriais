// Liga a API. É o que "npm start" executa.
import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { BilheteriaController } from './bilheteria.controller.js';
import { Fila, fila } from './fila.js';
import { Livro } from './livro.js';
import { Telao } from './telao.js';

@Module({
  imports: [ClientsModule.register([{ name: 'RABBITMQ', transport: Transport.RMQ, options: fila }])],
  controllers: [BilheteriaController],
  providers: [Fila, Livro, Telao],
})
class Api {}

// A página fica em outra porta, por isso o "cors".
const api = await NestFactory.create(Api, { cors: true });
api.enableShutdownHooks();
await api.listen(3000);
