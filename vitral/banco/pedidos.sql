-- O caderno de pedidos: a API escreve aqui e os desenhistas leem.
CREATE TABLE pedidos (
    id          text PRIMARY KEY,                 -- o nome sem acento nem espaço: "maria-clara"
    nome        text NOT NULL,
    estado      text NOT NULL DEFAULT 'na fila',  -- na fila, desenhando ou pronto
    desenhista  text,                             -- quem pegou o pedido
    segundos    real,                             -- quanto tempo o desenho levou
    pedido_em   timestamptz NOT NULL DEFAULT now(),
    pego_em     timestamptz
);

-- Achar o próximo da fila continua rápido mesmo com milhares de pedidos prontos.
CREATE INDEX fila ON pedidos (pedido_em) WHERE estado <> 'pronto';
