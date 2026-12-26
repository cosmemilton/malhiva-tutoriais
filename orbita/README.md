# Órbita

A página de um estúdio inventado, feita só com **HTML** e **CSS**. É o projeto da aula 01 da série do [Malhiva](https://malhiva.com.br).

São dois arquivos, sem JavaScript, sem banco de dados e sem senha. Por isso é um bom primeiro projeto para levar ao Docker.

## Rodar

Você só precisa do Docker aberto. Quem entrega a página é o Nginx, um servidor web que fica dentro do contêiner.

1. Na pasta do projeto, suba tudo:

   ```
   docker compose up -d --build
   ```

   É rápido, porque só baixa o Nginx e copia a página.

2. Abra <http://localhost:8080>.

Para parar, use `docker compose down`. O projeto não guarda nada, então não há dados a perder.

## Mudar a página

A pasta `public` é copiada para dentro da imagem na hora da montagem. Depois de mudar o HTML ou o CSS, rode `docker compose up -d --build` de novo e atualize o navegador.

## Onde está cada coisa

| Arquivo | Papel |
| --- | --- |
| `public/index.html` | os textos e a estrutura da página |
| `public/style.css` | o visual. O planeta e os anéis são desenhados aqui, sem nenhuma imagem |

## O que o Malhiva gerou

`compose.yaml`, `Dockerfile.malhiva.site`, `Dockerfile.malhiva.site.dockerignore`, `.env.example` e `LEIA-ME-MALHIVA.txt`. Para acompanhar a aula do zero, apague esses cinco arquivos e gere os seus. O projeto volta a ser só uma página.

O `.env.example` vem vazio, porque aqui não há nenhuma senha para preencher.

Duas escolhas da aula explicam esses arquivos:

- **HTML e CSS**, na origem do cartão `site`. Com essa escolha, o Malhiva sugere o Nginx e aponta para a pasta `public`.
- **Porta 80 no contêiner e 8080 no computador.** No `compose.yaml`, é a linha `127.0.0.1:8080:80`: à esquerda fica a porta que você abre no navegador, à direita a que o Nginx usa lá dentro.
