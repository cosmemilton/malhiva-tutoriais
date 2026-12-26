# Vitral

Uma API que recebe um nome e devolve um vitral desenhado só para ele. O mesmo nome sempre gera o mesmo desenho. É o projeto da aula 03 da série do [Malhiva](https://malhiva.com.br).

São cinco serviços, cada um com um papel:

| Serviço | Feito com | Papel |
| --- | --- | --- |
| `docs` | HTML, CSS e JavaScript | a documentação da API, com exemplos que funcionam de verdade |
| `api` | Python e FastAPI | recebe o pedido e responde na hora |
| `postgres` | PostgreSQL | guarda a fila de pedidos |
| `desenhista` | Rust, sem framework | pega o próximo pedido da fila e desenha o vitral |
| `redis` | Redis | guarda as imagens prontas por uma hora |

A API e o desenhista não se conhecem. A API anota o pedido no Postgres, o desenhista pega de lá, e a imagem pronta vai para o Redis. Por isso dá para ter um desenhista ou dez, sem mudar uma linha de código.

## Rodar

Você só precisa do Docker aberto. Python, Rust e os bancos ficam dentro dos contêineres.

1. Copie `.env.example` para `.env` e escolha a senha do banco:

   ```
   POSTGRES_PASSWORD=uma-senha-sua
   ```

2. Suba tudo:

   ```
   docker compose up -d --build
   ```

   A primeira vez leva alguns minutos, porque compila o desenhista em Rust. As próximas levam segundos.

3. Abra <http://localhost:8080>. A API responde em <http://localhost:8000>.

Para parar, use `docker compose down`. Os pedidos ficam guardados no volume `postgres-dados`. Só `docker compose down -v` apaga o volume.

A senha do banco vale a partir da primeira subida. Se quiser trocá-la depois, apague o volume ou mude a senha também dentro do PostgreSQL.

## As rotas

| Rota | O que faz |
| --- | --- |
| `POST /vitrais` com `{"nome": "Marina"}` | anota o pedido e responde `202`, ou `200` se a imagem já está no cache |
| `GET /vitrais/{id}` | diz se o pedido está na fila, desenhando ou pronto |
| `GET /vitrais/{id}.png` | entrega a imagem: 1200 por 1200, com fundo transparente |

## Fila cheia

Cada desenhista faz um vitral por vez, em uns dois segundos. Aqui são três trabalhando juntos, como no fim da aula. No Malhiva, é o campo **Réplicas** do cartão. No `compose.yaml`, são duas linhas:

```yaml
deploy:
  replicas: 3
```

Para mudar a quantidade, troque o número e rode `docker compose up -d`. A página e a API ficam com uma réplica só: cada uma usa uma porta do computador, e numa porta só cabe um contêiner.

Dois desenhistas nunca pegam o mesmo pedido. Quem cuida disso é o Postgres, com o `FOR UPDATE SKIP LOCKED` da consulta em `desenhista/src/main.rs`: a linha que um desenhista já reservou é pulada pelos outros.

## Onde está cada coisa

| Arquivo | Papel |
| --- | --- |
| `api/main.py` | as rotas da API |
| `banco/pedidos.sql` | a tabela de pedidos, criada quando o banco nasce |
| `desenhista/src/main.rs` | o trabalho do desenhista: pegar um pedido, desenhar e guardar |
| `desenhista/src/vitral.rs` | como o nome vira cores e formas |
| `docs/` | a página de documentação |

## O que o Malhiva gerou

`compose.yaml`, `.env.example`, `LEIA-ME-MALHIVA.txt` e, dentro de `api`, `desenhista` e `docs`, um `Dockerfile.malhiva` com o seu `.dockerignore`. Para acompanhar a aula do zero, apague esses nove arquivos e gere os seus.

Duas escolhas da aula explicam o Dockerfile:

- **Sem framework**, no cartão do desenhista. Ele não é um site, então não abre porta nem precisa de Axum ou Actix Web.
- **PostgreSQL** em **Drivers**, nos cartões da API e do desenhista. O `psycopg` do Python e o Diesel do Rust conversam com o banco por uma biblioteca do sistema, a `libpq`, que as imagens oficiais não trazem prontas para uso. É essa marca que põe a instalação no Dockerfile. Se você esquecer, a validação do Malhiva avisa.

A senha também não precisa ser copiada para os cartões da API e do desenhista. Ao ligar um cartão ao Postgres, o Malhiva entrega a senha na variável `PGPASSWORD`, que as duas bibliotecas leem sozinhas.
