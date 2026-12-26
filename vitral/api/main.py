"""A API do Vitral: anota os pedidos no Postgres e entrega as imagens que estão no Redis."""

import re
import unicodedata

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool
from pydantic import BaseModel, Field
from redis import Redis

# "postgres" e "redis" são os nomes dos cartões. A senha vem na variável PGPASSWORD, que o driver lê sozinho.
banco = ConnectionPool("host=postgres user=app dbname=app", kwargs={"row_factory": dict_row}, open=True)
cache = Redis(host="redis")

# A documentação é a página do serviço docs, por isso a automática do FastAPI fica desligada.
app = FastAPI(title="Vitral", docs_url=None, redoc_url=None)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


class Pedido(BaseModel):
    nome: str = Field(max_length=40)


def apelido(nome: str) -> str:
    """Maria Clara e maria-clara são o mesmo pedido: sem acento, em minúsculas e com hífen."""
    letras = [letra for letra in unicodedata.normalize("NFKD", nome) if not unicodedata.combining(letra)]
    return re.sub(r"[\W_]+", "-", "".join(letras).casefold()).strip("-")


@app.post("/vitrais", status_code=202)
def pedir(pedido: Pedido, resposta: Response):
    id = apelido(pedido.nome)
    if not id:
        raise HTTPException(422, "Escreva um nome com pelo menos uma letra ou um número.")
    if cache.exists(f"vitral:{id}"):
        resposta.status_code = 200
        return {"id": id, "estado": "pronto", "origem": "cache", "imagem": f"/vitrais/{id}.png"}
    with banco.connection() as conexao:
        conexao.execute(
            """INSERT INTO pedidos (id, nome) VALUES (%s, %s)
               ON CONFLICT (id) DO UPDATE SET estado = 'na fila', pedido_em = now()
                                        WHERE pedidos.estado = 'pronto'""",
            (id, pedido.nome.strip()),
        )
    return {"id": id, "estado": "na fila"}


@app.get("/vitrais/{id}.png")
def baixar(id: str):
    imagem = cache.get(f"vitral:{id}")
    if imagem is None:
        raise HTTPException(404, "Este vitral não está no cache. Peça de novo: o desenho volta igual.")
    # O navegador não guarda a imagem. Assim, quem responde rápido na segunda vez é mesmo o Redis.
    return Response(imagem, media_type="image/png", headers={"Cache-Control": "no-store"})


@app.get("/vitrais/{id}")
def acompanhar(id: str):
    with banco.connection() as conexao:
        pedido = conexao.execute(
            "SELECT id, nome, estado, desenhista, segundos FROM pedidos WHERE id = %s", (id,)
        ).fetchone()
    if pedido is None:
        raise HTTPException(404, "Ninguém pediu este vitral ainda.")
    if pedido["estado"] == "pronto":
        pedido["imagem"] = f"/vitrais/{id}.png"
    return pedido


@app.get("/saude")
def saude():
    return {"api": "no ar"}
