@php
    $total = $tarefas->count();
    $abertas = $total - $feitas;
    $hoje = now();
@endphp
<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Pauta</title>
    <link rel="icon" href="/favicon.svg">
    <link rel="stylesheet" href="/css/pauta.css">
</head>
<body>
    <aside class="capa">
        <a class="marca" href="/">pauta.</a>

        <div class="dia">
            <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="46"/>
                @if ($feitas)
                    <circle class="feito" cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="{{ round($feitas / $total * 100) }} 100"/>
                @endif
            </svg>
            <time datetime="{{ $hoje->toDateString() }}">
                <span>{{ $hoje->isoFormat('dddd') }}</span>
                <strong>{{ $hoje->day }}</strong>
                <span>{{ $hoje->isoFormat('MMMM') }}</span>
            </time>
        </div>

        <p class="placar">
            @if ($total)
                <b>{{ $feitas }} de {{ $total }}</b> {{ $total === 1 ? 'tarefa feita' : 'tarefas feitas' }}
            @else
                <b>Dia em branco</b> comece pela primeira linha
            @endif
        </p>
    </aside>

    <main class="folha">
        <h1>
            @if (! $total)
                Pauta livre.
            @elseif (! $abertas)
                Tudo feito.
            @else
                {{ $abertas === 1 ? 'Falta' : 'Faltam' }} <em>{{ $abertas }}</em>.
            @endif
            @if ($etiqueta)
                <a class="etiqueta" href="/" style="--matiz: {{ crc32($etiqueta) * 17 % 360 }}">{{ $etiqueta }} ×</a>
            @endif
        </h1>

        <form class="nova" method="post" action="/tarefas">
            @csrf
            <input name="texto" aria-label="Nova tarefa" placeholder="O que entra na pauta? Use #etiqueta se quiser" maxlength="140" autocomplete="off" required autofocus>
            @error('texto') <p class="aviso" role="alert">{{ $message }}</p> @enderror
            <button>Adicionar</button>
        </form>

        <ul class="lista">
            @foreach ($tarefas as $tarefa)
                <li @class(['tarefa', 'feita' => $tarefa->feita_em, 'agora' => session('agora') === $tarefa->id])
                    style="view-transition-name: t{{ $tarefa->id }}">
                    <form method="post" action="/tarefas/{{ $tarefa->id }}">
                        @csrf @method('patch')
                        <button class="marcar" aria-label="{{ $tarefa->feita_em ? 'Reabrir' : 'Concluir' }}: {{ $tarefa->titulo }}">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 13 4.5 4.5L19 7"/></svg>
                        </button>
                    </form>

                    <p class="titulo">
                        <span>{{ $tarefa->titulo }}</span>
                        @foreach ($tarefa->etiquetas ?? [] as $nome)
                            <a class="etiqueta" href="/?etiqueta={{ urlencode($nome) }}" style="--matiz: {{ crc32($nome) * 17 % 360 }}">{{ $nome }}</a>
                        @endforeach
                    </p>

                    <form method="post" action="/tarefas/{{ $tarefa->id }}">
                        @csrf @method('delete')
                        <button class="tirar" aria-label="Apagar: {{ $tarefa->titulo }}">×</button>
                    </form>
                </li>
            @endforeach
        </ul>
    </main>
</body>
</html>
