# Plateia

A bilheteria de um show com 120 lugares. Quando as vendas abrem, 200 pessoas pedem ingresso ao mesmo tempo: todas são atendidas e nenhuma poltrona é vendida duas vezes. É o projeto da aula 04 da série do [Malhiva](https://malhiva.com.br).

São sete serviços, cada um com um papel:

| Serviço | Feito com | Papel |
| --- | --- | --- |
| `site` | React e Vite | o mapa das poltronas e a compra do ingresso |
| `api` | NestJS | recebe o pedido, coloca na fila e responde na hora |
| `rabbitmq` | RabbitMQ | guarda a fila de pedidos |
| `bilheteiro` | NestJS, no mesmo projeto da API | tira um pedido por vez da fila e vende a poltrona |
| `mysql` | MySQL | o livro oficial: quem comprou cada poltrona |
| `memcached` | Memcached | o telão com o mapa pronto, trocado a cada segundo |
| `montagem` | NestJS, no mesmo projeto da API | cria as tabelas e as 120 poltronas, e termina |

A API não vende nada. Ela só coloca o pedido na fila, e por isso responde rápido mesmo com o teatro lotado de gente na porta. Quem vende são os bilheteiros, e dá para ter um ou dez sem mudar uma linha de código.

## Rodar

Você só precisa do Docker aberto. Node, MySQL, RabbitMQ e Memcached ficam dentro dos contêineres.

1. Copie `.env.example` para `.env` e escolha a senha do banco:

   ```
   MYSQL_ROOT_PASSWORD=uma-senha-sua
   ```

2. Suba tudo:

   ```
   docker compose up -d --build
   ```

   A primeira vez leva alguns minutos, porque baixa as imagens. As próximas levam segundos.

3. Abra <http://localhost:8090>.

A API responde em <http://localhost:3000>. O painel web do RabbitMQ fica em <http://localhost:15672>, com usuário `guest` e senha `guest`.

Para parar, use `docker compose down`. As vendas e a fila ficam guardadas nos volumes. Só `docker compose down -v` apaga tudo.

A senha do banco vale a partir da primeira subida. Se quiser trocá-la depois, apague os volumes ou mude a senha também dentro do MySQL.

## Derrube um bilheteiro

Clique em **Chamar 200 pessoas** e, com a fila ainda grande, rode:

```
docker kill plateia-bilheteiro-2
```

O pedido que estava com ele volta para a fila e outro bilheteiro atende. A página mostra isso em **Voltaram para a fila**. No fim, são 200 pessoas atendidas do mesmo jeito. Para trazer o bilheteiro de volta, rode `docker start plateia-bilheteiro-2`.

Três cuidados garantem que ninguém perde o lugar e nenhuma poltrona sai duas vezes:

- **O pedido só sai da fila depois da venda.** O bilheteiro avisa o RabbitMQ quando termina. Sem esse aviso, o pedido volta.
- **A venda é uma transação.** Ou a compra e a poltrona ficam anotadas no MySQL, ou nenhuma das duas.
- **Cada pedido tem um número único.** Se o mesmo pedido chegar duas vezes, a segunda é ignorada.

## As rotas

| Rota | O que faz |
| --- | --- |
| `GET /mapa` | as poltronas e os bilheteiros; diz se veio do Memcached ou do MySQL |
| `POST /compras` com `{"nome": "Marina", "poltrona": "D7"}` | põe o pedido na fila e responde `202` |
| `GET /compras/{id}` | diz se o pedido está na fila, se foi vendido ou se ficou sem lugar |
| `GET /fila` | quantos pedidos esperam e quantos bilheteiros atendem |
| `POST /abertura` | chama 200 pessoas |
| `DELETE /sessao` | esvazia a plateia |

## Onde está cada coisa

| Arquivo | Papel |
| --- | --- |
| `servidor/src/main.ts` | liga a API |
| `servidor/src/bilheteria.controller.ts` | as rotas da API |
| `servidor/src/fila.ts` | a conversa com o RabbitMQ |
| `servidor/src/telao.ts` | a conversa com o Memcached |
| `servidor/src/livro.ts` | a conversa com o MySQL e a venda |
| `servidor/src/bilheteiro.ts` | liga um bilheteiro |
| `servidor/src/atendimento.controller.ts` | o que o bilheteiro faz com cada pedido |
| `servidor/src/montagem.ts` | cria as tabelas e as poltronas |
| `site/src/` | a página |

## O que o Malhiva gerou

`compose.yaml`, `.env.example`, `LEIA-ME-MALHIVA.txt`, `servidor/Dockerfile.malhiva.api` e `site/Dockerfile.malhiva.site`, cada Dockerfile com o seu `.dockerignore`. Para acompanhar a aula do zero, apague esses sete arquivos e gere os seus.

Algumas escolhas da aula explicam o Compose:

- **Um build para três cartões.** `bilheteiro` e `montagem` reutilizam o build da `api`. Muda só o comando que cada um executa.
- **Aguarda concluir**, da `api` e do `bilheteiro` até a `montagem`. Ninguém vende antes de as poltronas estarem no lugar.
- **Painel web**, no cartão do RabbitMQ. Troca a imagem pela versão que traz o painel e abre a porta 15672.
- **Volume persistente**, também no RabbitMQ. É o que mantém a fila guardada entre um `down` e um `up`.
