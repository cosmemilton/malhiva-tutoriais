<?php

use App\Http\Controllers\TarefaController;
use Illuminate\Support\Facades\Route;

Route::controller(TarefaController::class)->group(function () {
    Route::get('/', 'index');
    Route::post('/tarefas', 'store');
    Route::patch('/tarefas/{tarefa}', 'update');
    Route::delete('/tarefas/{tarefa}', 'destroy');
});
