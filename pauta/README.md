# Pauta

Lista de tarefas com cara de caderno, feita em **Laravel** com **MongoDB**. É o projeto da aula 02 da série do [Malhiva](https://malhiva.com.br).

Escreva a tarefa e tecle Enter. Um `#nome` no meio do texto vira etiqueta, e clicar na etiqueta filtra a lista. Não há JavaScript: são páginas do Laravel com CSS.

## Rodar

Você só precisa do Docker aberto. PHP, Composer e MongoDB ficam dentro dos contêineres.

1. Copie `.env.example` para `.env` e preencha as duas linhas:

   | Variável | O que colocar |
   | --- | --- |
   | `APP_KEY` | exatamente 32 caracteres, sem acento, à sua escolha |
   | `MONGO_INITDB_ROOT_PASSWORD` | a senha do banco |

   Se preferir uma chave aleatória, este comando gera uma:

   ```
   docker run --rm php:8.4-apache php -r "echo bin2hex(random_bytes(16));"
   ```

2. Suba tudo:

   ```
   docker compose up -d --build
   ```

   A primeira vez leva alguns minutos, porque instala o driver do banco e baixa o Laravel. As próximas levam segundos.

3. Abra <http://localhost:8080>.

Para parar, use `docker compose down`. As tarefas ficam guardadas no volume `mongo-dados` e voltam na próxima vez. Só `docker compose down -v` apaga o volume.

A senha do banco vale a partir da primeira subida. Se quiser trocá-la depois, apague o volume ou mude a senha também dentro do MongoDB.

Num computador lento ou ocupado, o `up` pode parar com a mensagem `container pauta-mongo-1 is unhealthy`: o banco demorou a responder. Espere alguns segundos e rode `docker compose up -d` de novo.

## Onde está cada coisa

| Arquivo | Papel |
| --- | --- |
| `routes/web.php` | as quatro rotas: listar, criar, concluir e apagar |
| `app/Http/Controllers/TarefaController.php` | o que cada rota faz |
| `app/Models/Tarefa.php` | a tarefa, com as etiquetas dentro do próprio documento |
| `resources/views/pauta.blade.php` | a tela |
| `public/css/pauta.css` | o visual |
| `config/database.php` | a conexão com o MongoDB, lida das variáveis do Compose |

## O que o Malhiva gerou

`compose.yaml`, `Dockerfile.malhiva.app`, `Dockerfile.malhiva.app.dockerignore`, `.env.example` e `LEIA-ME-MALHIVA.txt`. Para acompanhar a aula do zero, apague esses cinco arquivos e gere os seus.

O PHP precisa de um **driver** para conversar com o MongoDB, e a imagem do PHP não traz esse driver. Por isso, no cartão do app, a aula marca **MongoDB** em **Drivers**. É essa marca que põe a instalação no Dockerfile:

```dockerfile
COPY --from=mlocati/php-extension-installer:2 ["/usr/bin/install-php-extensions","/usr/local/bin/"]
RUN install-php-extensions mongodb
```

Se você esquecer de marcar, a validação do Malhiva avisa. Sem o driver, o `docker compose up` para no `composer install`, com a mensagem `requires ext-mongodb`.
