# Vigia

Um programa de Windows que fica de olho nos seus sites e serviços, e roda no Docker, dentro de um contêiner Linux. É o projeto da aula 05 da série do [Malhiva](https://malhiva.com.br).

Imagine que o seu site caiu de madrugada e voltou antes de você acordar. Sem um vigia, você não sabe se ele caiu mesmo, a que horas, nem por quanto tempo. O Vigia faz três coisas, uma atrás da outra:

1. **Chama** cada endereço da lista, de 3 em 3 segundos, para ver se alguém atende.
2. **Anota** no diário a hora em que cada um caiu, a hora em que voltou e quanto tempo ficou fora.
3. **Mostra** tudo numa página: mar calmo quando o endereço responde, tempestade quando ele cai.

Ele não conserta nada e não manda aviso.

O `Vigia.exe` é um programa comum de Windows, de 64 bits. O mesmo arquivo abre com dois cliques no Windows e roda no Docker, sem recompilar. Quem faz a ponte é o [Wine](https://www.winehq.org), que atende no Linux os pedidos que o programa faria ao Windows. A placa no alto da página mostra onde ele está.

## Quem é quem

São só duas peças:

| Serviço | Feito com | Papel |
| --- | --- | --- |
| `vigia` | Free Pascal, para Windows | chama, anota e mostra. A página (o frontend) mora dentro do próprio `Vigia.exe` |
| `postgres` | PostgreSQL | é o caderno, onde as anotações ficam guardadas |

Os sites vigiados ficam do lado de fora, na internet. Eles não fazem parte do projeto.

## Rodar

Você só precisa do Docker aberto. O Wine e o banco ficam dentro dos contêineres, e o programa já vem compilado.

1. Copie `.env.example` para `.env` e escolha a senha do banco:

   ```
   POSTGRES_PASSWORD=uma-senha-sua
   ```

2. Suba tudo:

   ```
   docker compose up -d --build
   ```

   A primeira vez leva alguns minutos, porque baixa e prepara o Wine. Depois disso, a página abre em poucos segundos.

3. Abra <http://localhost:8050>.

Para parar, use `docker compose down`. O diário fica guardado no volume `postgres-dados`. Só `docker compose down -v` apaga o volume.

## Fazer uma tempestade

Ninguém precisa derrubar um site de verdade. Dá para esconder um deles só do Vigia:

```
docker run -d --name bloqueio --network vigia_aplicacao --network-alias github.com alpine sleep infinity
```

Esse comando cria um contêiner vazio, coloca na rede do projeto e dá para ele o nome `github.com`. Quando o Vigia procura o GitHub, encontra esse contêiner, e ninguém atende. Em poucos segundos o mar vira, a luz de alarme acende e o diário anota a hora. O GitHub continua no ar: no seu navegador, ele abre normalmente.

Para desfazer, apague o contêiner:

```
docker rm -f bloqueio
```

O mar acalma, e o diário anota quanto tempo durou.

O nome da rede começa com o nome da pasta do projeto. Se a sua pasta não se chama `vigia`, procure a rede que termina em `_aplicacao` com `docker network ls`. Apague o `bloqueio` também antes de usar `docker compose down`, porque a rede só sai quando não há mais ninguém nela.

Os risquinhos em volta de cada vidro são as últimas chamadas. Quanto mais comprido o risco, mais o endereço demorou para responder. Os vermelhos ficaram sem resposta.

## O mesmo programa no Windows

O Vigia nasceu para o Windows, e lá ele não precisa do Wine nem do Docker. É a pasta `programa`: o `Vigia.exe` e a DLL que ele usa.

Se o projeto estiver no ar, pare o contêiner, porque os dois usam a porta 8050:

```
docker compose stop vigia
```

Abra `programa/Vigia.exe` com dois cliques e volte a <http://localhost:8050>. A placa agora diz que ele está no Windows. Sem o PostgreSQL por perto, o diário fica só na memória, até o programa ser fechado.

Se você baixou o projeto da internet, o Windows pode avisar que não conhece o programa, porque ele não tem assinatura digital. Se preferir, compile o seu, como está mais abaixo.

## A pasta wine

Esta pasta só existe por causa do Docker: no Windows, o programa não precisa dela. Ela é montada em dois passos:

1. O ZIP do Malhiva cria `wine/vigia`, com o Dockerfile e uma pasta `bin` vazia. O Malhiva não tem o programa, por isso só prepara o lugar.
2. Copie os arquivos da pasta `programa` para dentro de `wine/vigia/bin`. É essa pasta que o Dockerfile leva para o contêiner.

Neste projeto, isso já está pronto. Para usar o seu programa, faça igual: ponha em `bin` o `.exe` e as DLLs dele. A pasta do meio, `vigia`, tem o nome que você deu ao cartão no Malhiva.

## Escolher quem é vigiado

- **No Malhiva:** no cartão do `vigia`, em **Argumentos (um por linha)**. Cada linha é um endereço, no formato `Nome=servidor:porta`. Sem a porta, vale a 443, que é a dos sites.
- **Na página:** em **Abrir outra janela**. O que você inclui assim fica guardado no banco e volta na próxima partida.

Um cartão do mesmo Compose é chamado pelo nome dele, como `postgres:5432`. Para vigiar algo que está no seu computador, fora deste projeto, o Docker Desktop oferece o nome `host.docker.internal`, por exemplo `host.docker.internal:3000`.

## Compilar

Só é preciso se você mudar o código. O programa é feito em [Free Pascal](https://www.freepascal.org), que é gratuito e de código aberto. O instalador é o `fpc-3.2.2.win32.and.win64.exe`, que gera programas de 32 e de 64 bits.

No PowerShell, na pasta do projeto:

```powershell
fpc -Twin64 -Px86_64 -O2 -Xs -XX -CX "-FUcodigo" "-oprograma\Vigia.exe" codigo\Vigia.lpr
copy programa\* wine\vigia\bin
docker compose up -d --build
```

O primeiro comando compila e põe o `Vigia.exe` na pasta `programa`, em um ou dois segundos. O segundo leva a cópia para a pasta do Docker, e o terceiro monta o contêiner de novo. Se o Windows disser que não conhece o `fpc`, escreva o caminho completo, como `C:\FPC\3.2.2\bin\i386-win32\fpc.exe`. As sobras da compilação ficam em `codigo`, e o `.gitignore` já deixa todas fora do Git.

## Onde está cada coisa

| Arquivo | Papel |
| --- | --- |
| `codigo/Vigia.lpr` | o começo do programa: lê a lista e liga as partes |
| `codigo/Postos.pas` | chama os endereços, cada um na sua própria thread |
| `codigo/Diario.pas` | o diário e a conversa com o PostgreSQL |
| `codigo/Painel.pas` | entrega a página e responde aos pedidos dela |
| `codigo/Navio.pas` | descobre se está no Windows ou no Wine |
| `codigo/pagina/` | a página. Quem desenha o mar é o `mar.js` |
| `codigo/Vigia.rc` | o que vai embutido no `.exe`: o ícone, a versão e a página |
| `programa/` | o programa pronto, do jeito que roda no Windows: `Vigia.exe`, `libpq.dll` e a licença dela |
| `wine/vigia/bin/` | a cópia da pasta `programa` que entra no contêiner |

A `libpq.dll` é a biblioteca oficial que conversa com o PostgreSQL. Um programa de Windows precisa das suas DLLs por perto também no Docker, por isso ela fica ao lado do `.exe`. Sem ela, o Vigia funciona, mas o diário não vai para o banco. Esta foi compilada do [código-fonte oficial do PostgreSQL 17.12](https://ftp.postgresql.org/pub/source/v17.12/), sem criptografia, compactação e login pela conta do Windows, que o Vigia não usa dentro da rede do Docker.

## O que o Malhiva gerou

`compose.yaml`, `.env.example`, `LEIA-ME-MALHIVA.txt` e a pasta `wine`, com o `Dockerfile.vigia.wine` e o seu `.dockerignore`. Para acompanhar a aula do zero, apague a pasta `wine` e esses três arquivos, e gere os seus. O projeto volta a ser só um programa de Windows.

As escolhas do cartão **Windows**:

- **Arquitetura do programa:** Windows 64 bits, porque o `Vigia.exe` é de 64 bits. Para um programa de 32 bits, escolha a outra opção.
- **Executável relativo a bin/:** `Vigia.exe`.
- **Argumentos:** `Banco=postgres:5432`, `Malhiva=malhiva.com.br:443` e `GitHub=github.com:443`, um por linha.
- **Tela virtual:** desligada. O Vigia não abre janela, ele conversa pela página.
- **Porta interna** e **Porta local:** 8050.

A senha não precisa ser copiada para o cartão do `vigia`. Ao ligar o cartão ao Postgres, o Malhiva entrega a senha na variável `PGPASSWORD`, que a `libpq.dll` lê sozinha.
