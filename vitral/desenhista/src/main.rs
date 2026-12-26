//! O desenhista: pega um pedido por vez no Postgres, desenha o vitral e deixa a imagem no Redis.

mod vitral;

use diesel::sql_types::{Float, Text};
use diesel::{prelude::*, sql_query};
use redis::Commands;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};
use std::{env, error::Error, thread};

const UMA_HORA: u64 = 60 * 60;

#[derive(QueryableByName)]
struct Pedido {
    #[diesel(sql_type = Text)]
    id: String,
    #[diesel(sql_type = Text)]
    nome: String,
}

fn main() -> Result<(), Box<dyn Error>> {
    // "postgres" e "redis" são os nomes dos cartões. A senha vem na variável PGPASSWORD, que o driver lê sozinho.
    let mut banco = PgConnection::establish("postgres://app@postgres/app")?;
    let mut cache = redis::Client::open("redis://redis")?.get_connection()?;
    let eu = env::var("HOSTNAME").unwrap_or_else(|_| "desenhista".into());

    // Quando o Docker manda parar, termina o desenho que está na mão e só então sai.
    let parar = Arc::new(AtomicBool::new(false));
    signal_hook::flag::register(signal_hook::consts::SIGTERM, parar.clone())?;

    println!("esperando pedidos");
    while !parar.load(Ordering::Relaxed) {
        let Some(pedido) = proximo(&mut banco, &eu)? else {
            thread::sleep(Duration::from_millis(100));
            continue;
        };
        let inicio = Instant::now();
        let imagem = vitral::desenhar(&pedido.id);
        let segundos = inicio.elapsed().as_secs_f32();
        let () = cache.set_ex(format!("vitral:{}", pedido.id), imagem, UMA_HORA)?;
        concluir(&mut banco, &pedido.id, segundos)?;
        println!("{}: pronto em {segundos:.1} s", pedido.nome);
    }
    Ok(())
}

/// Reserva o pedido mais antigo da fila. Com o SKIP LOCKED, dois desenhistas nunca pegam o mesmo.
fn proximo(banco: &mut PgConnection, eu: &str) -> QueryResult<Option<Pedido>> {
    sql_query(
        "UPDATE pedidos SET estado = 'desenhando', desenhista = $1, pego_em = now()
          WHERE id = (SELECT id FROM pedidos
                       WHERE estado = 'na fila'
                          OR (estado = 'desenhando' AND pego_em < now() - interval '1 minute')
                       ORDER BY pedido_em
                       LIMIT 1
                         FOR UPDATE SKIP LOCKED)
      RETURNING id, nome",
    )
    .bind::<Text, _>(eu)
    .get_result(banco)
    .optional()
}

fn concluir(banco: &mut PgConnection, id: &str, segundos: f32) -> QueryResult<usize> {
    sql_query("UPDATE pedidos SET estado = 'pronto', segundos = $1 WHERE id = $2")
        .bind::<Float, _>(segundos)
        .bind::<Text, _>(id)
        .execute(banco)
}
