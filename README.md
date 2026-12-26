# Tutoriais do Malhiva

Os projetos das aulas em vídeo do [Malhiva](https://malhiva.com.br), um editor visual de Docker Compose, gratuito e de código aberto. Cada pasta é um projeto completo, com o Compose já pronto.

| Aula | Pasta | O que é | Feito com |
| --- | --- | --- | --- |
| 01 | [`orbita`](orbita) | a página de um estúdio inventado | HTML, CSS e Nginx |
| 02 | [`pauta`](pauta) | uma lista de tarefas com cara de caderno | Laravel e MongoDB |
| 03 | [`vitral`](vitral) | uma API que desenha um vitral para cada nome | Python, Rust, PostgreSQL e Redis |
| 04 | [`plateia`](plateia) | a bilheteria de um show, com 200 pessoas na fila | React, NestJS, MySQL, RabbitMQ e Memcached |
| 05 | [`vigia`](vigia) | um programa de Windows que vigia sites, rodando no Linux | Free Pascal, Wine e PostgreSQL |

O README de cada pasta explica o projeto, mostra onde está cada coisa e diz como refazer a aula do zero.

## Rodar um projeto

Você só precisa do [Docker Desktop](https://www.docker.com/products/docker-desktop/) aberto. As linguagens e os bancos ficam dentro dos contêineres.

1. Baixe os projetos: no botão **Code**, escolha **Download ZIP** e extraia tudo.
2. Abra o terminal na pasta do projeto, por exemplo `pauta`.
3. Copie `.env.example` para `.env` e preencha as senhas. O `orbita` não tem senha e dispensa este passo.
4. Suba tudo:

   ```
   docker compose up -d --build
   ```

5. Abra o endereço do projeto:

   | Pasta | Endereço |
   | --- | --- |
   | `orbita`, `pauta` e `vitral` | <http://localhost:8080> |
   | `plateia` | <http://localhost:8090> |
   | `vigia` | <http://localhost:8050> |

Para parar, use `docker compose down` na mesma pasta.

## Dois cuidados

- **Um projeto por vez.** `orbita`, `pauta` e `vitral` usam a mesma porta, a 8080. Pare um antes de subir o outro. Se esquecer, o Docker avisa: `port is already allocated`.
- **Mantenha o nome das pastas.** O Docker usa o nome da pasta para dar nome aos contêineres e à rede, e alguns comandos das aulas citam esses nomes, como `docker kill plateia-bilheteiro-2`.
