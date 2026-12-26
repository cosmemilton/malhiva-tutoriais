<?php

namespace App\Models;

use MongoDB\Laravel\Eloquent\Model;

/**
 * Cada tarefa é um documento da coleção "tarefas":
 *
 *   { titulo: "Comprar café", etiquetas: ["casa"], feita_em: null }
 *
 * As etiquetas moram dentro do próprio documento, sem tabela extra.
 */
class Tarefa extends Model
{
    protected $table = 'tarefas';

    protected $fillable = ['titulo', 'etiquetas', 'feita_em'];

    protected $casts = ['feita_em' => 'datetime'];

    /** Transforma "Comprar café #casa" em título e etiquetas. */
    public static function doTexto(string $texto): self
    {
        preg_match_all('/#([\p{L}\d_-]+)/u', $texto, $achadas);
        $titulo = trim(preg_replace('/\s*#[\p{L}\d_-]+/u', '', $texto));

        return self::create([
            'titulo' => $titulo ?: $texto,
            'etiquetas' => array_values(array_unique(array_map('mb_strtolower', $achadas[1]))),
            'feita_em' => null,
        ]);
    }
}
