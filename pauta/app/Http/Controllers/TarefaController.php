<?php

namespace App\Http\Controllers;

use App\Models\Tarefa;
use Illuminate\Http\Request;

class TarefaController
{
    public function index(Request $request)
    {
        // Só texto: um array na URL viraria operador de busca no MongoDB.
        $etiqueta = is_string($request->query('etiqueta')) ? $request->query('etiqueta') : null;

        $tarefas = Tarefa::query()
            ->when($etiqueta, fn ($busca) => $busca->where('etiquetas', $etiqueta))
            ->orderBy('feita_em')          // em aberto primeiro
            ->orderByDesc('created_at')
            ->get();

        return view('pauta', [
            'tarefas' => $tarefas,
            'feitas' => $tarefas->whereNotNull('feita_em')->count(),
            'etiqueta' => $etiqueta,
        ]);
    }

    public function store(Request $request)
    {
        $dados = $request->validate(['texto' => 'required|string|max:140'], [
            'texto.required' => 'Escreva alguma coisa antes de adicionar.',
            'texto.max' => 'Use até 140 caracteres.',
        ]);

        return redirect('/')->with('agora', Tarefa::doTexto($dados['texto'])->id);
    }

    public function update(Tarefa $tarefa)
    {
        $tarefa->update(['feita_em' => $tarefa->feita_em ? null : now()]);

        return back()->with('agora', $tarefa->id);
    }

    public function destroy(Tarefa $tarefa)
    {
        $tarefa->delete();

        return back();
    }
}
