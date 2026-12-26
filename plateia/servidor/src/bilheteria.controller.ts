import { randomUUID } from 'node:crypto';
import { setTimeout as esperar } from 'node:timers/promises';
import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { Fila } from './fila.js';
import { Livro } from './livro.js';
import { sorteiaNome } from './publico.js';
import { Telao } from './telao.js';

@Controller()
export class BilheteriaController {
  constructor(
    private readonly fila: Fila,
    private readonly livro: Livro,
    private readonly telao: Telao,
  ) {}

  /** O mapa das poltronas, que a página pede o tempo todo. Quase sempre vem do Memcached. */
  @Get('mapa')
  mapa() {
    return this.telao.mostrar('mapa', () => this.livro.mapa());
  }

  /** Põe o pedido na fila e responde na hora. Quem vende é o bilheteiro. */
  @Post('compras')
  @HttpCode(202)
  async comprar(@Body() { nome, poltrona }: { nome?: string; poltrona?: string }) {
    const comprador = String(nome ?? '').trim().slice(0, 40);
    if (!comprador) throw new BadRequestException('Diga o seu nome.');
    if (!/^[A-I]\d{1,2}$/.test(String(poltrona))) throw new BadRequestException('Escolha uma poltrona.');
    const id = randomUUID();
    await this.fila.entrar({ id, nome: comprador, poltrona });
    return { id, estado: 'na fila' };
  }

  /** Enquanto o pedido não está no livro, ele está na fila. */
  @Get('compras/:id')
  async compra(@Param('id') id: string) {
    const compra = await this.livro.compra(id);
    if (!compra) return { id, estado: 'na fila' };
    return { ...compra, estado: compra.poltrona ? 'vendida' : 'sem lugar' };
  }

  @Get('fila')
  situacao() {
    return this.fila.situacao();
  }

  /** Abre as vendas: 200 pessoas pedem ao mesmo tempo, e cada uma aceita a melhor poltrona livre. */
  @Post('abertura')
  @HttpCode(202)
  async abrir() {
    const pessoas = Array.from({ length: 200 }, () => ({ id: randomUUID(), nome: sorteiaNome() }));
    await Promise.all(pessoas.map((pessoa) => this.fila.entrar(pessoa)));
    return { pessoas: pessoas.length };
  }

  /** Começa uma sessão nova, com a plateia vazia. */
  @Delete('sessao')
  @HttpCode(204)
  async recomecar() {
    await this.fila.esvaziar();
    await esperar(700); // quem já está no guichê termina de ser atendido
    await this.livro.recomecar();
    await this.telao.apagar('mapa');
  }
}
