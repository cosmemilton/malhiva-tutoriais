unit Diario;

{ O diário de bordo: quem parou de responder, quem voltou e quando.

  Anotar é instantâneo, porque fica na memória. Quem leva as anotações para o PostgreSQL é uma
  thread separada, o escrivão. Se o banco ainda não abriu, ou se caiu, ele espera e tenta de novo
  sem atrapalhar a vigia. }

{$mode objfpc}{$H+}

interface

uses
  fpjson;

var
  { Chamada para cada serviço que o banco lembra de ter visto na página. }
  AoLembrar: function(Nome, Endereco: string): string;

procedure AbrirDiario;
procedure Anotar(const Posto, Fato: string; Segundos: Int64);
procedure LembrarPosto(const Nome, Endereco: string);
procedure EsquecerPosto(const Nome: string);
function DiarioComoJSON: TJSONObject;

implementation

uses
  Windows, Classes, SysUtils, sqldb, pqconnection, Navio;

const
  NaPagina = 40;   // quantas linhas do diário a página mostra

  Montagem: array[0..1] of string = (
    'CREATE TABLE IF NOT EXISTS diario (' +
    '  id serial PRIMARY KEY, quando timestamptz NOT NULL, posto text NOT NULL,' +
    '  fato text NOT NULL, segundos integer NOT NULL)',
    'CREATE TABLE IF NOT EXISTS postos (nome text PRIMARY KEY, endereco text NOT NULL)');

type
  TLinha = record
    Quando, Posto, Fato: string;
    Segundos: Int64;
  end;

  TTarefa = record                // um comando esperando a vez de ir para o banco
    SQL: string;
    Valores: array of string;
  end;

const
  Conferir: TTarefa = (SQL: 'SELECT 1'; Valores: nil);

type
  TEscrivao = class(TThread)
  private
    FBanco: TPQConnection;
    FTransacao: TSQLTransaction;
    FLido: Boolean;
    procedure Abrir;
    procedure Ler;
    procedure Executar(const Tarefa: TTarefa);
  protected
    procedure Execute; override;
  end;

var
  Trava: TRTLCriticalSection;
  Linhas: array of TLinha;        // da mais nova para a mais antiga
  Fila: array of TTarefa;
  NoBanco: string;                // versão do PostgreSQL; vazio enquanto ele não abre

procedure MudarBanco(const Nome: string);
begin
  EnterCriticalSection(Trava);
  NoBanco := Nome;
  LeaveCriticalSection(Trava);
end;

procedure PorNaFila(const SQL: string; const Valores: array of string);
var
  Tarefa: TTarefa;
  I: Integer;
begin
  Tarefa.SQL := SQL;
  SetLength(Tarefa.Valores, Length(Valores));
  for I := 0 to High(Valores) do
    Tarefa.Valores[I] := Valores[I];
  EnterCriticalSection(Trava);
  try
    Insert(Tarefa, Fila, Length(Fila));
  finally
    LeaveCriticalSection(Trava);
  end;
end;

procedure Anotar(const Posto, Fato: string; Segundos: Int64);
var
  Linha: TLinha;
begin
  Linha.Quando := Agora;
  Linha.Posto := Posto;
  Linha.Fato := Fato;
  Linha.Segundos := Segundos;
  EnterCriticalSection(Trava);
  try
    Insert(Linha, Linhas, 0);
    if Length(Linhas) > NaPagina then
      SetLength(Linhas, NaPagina);
  finally
    LeaveCriticalSection(Trava);
  end;

  PorNaFila('INSERT INTO diario (quando, posto, fato, segundos)' +
    ' VALUES (CAST(:quando AS timestamptz), :posto, :fato, CAST(:segundos AS integer))',
    [Linha.Quando, Posto, Fato, IntToStr(Segundos)]);

  if Fato = 'caiu' then
    Dizer(Posto + ' parou de responder')
  else if Fato = 'voltou' then
    Dizer(Posto + ' voltou, depois de ' + IntToStr(Segundos) + ' s');
end;

procedure LembrarPosto(const Nome, Endereco: string);
begin
  PorNaFila('INSERT INTO postos (nome, endereco) VALUES (:nome, :endereco)' +
    ' ON CONFLICT (nome) DO UPDATE SET endereco = excluded.endereco', [Nome, Endereco]);
end;

procedure EsquecerPosto(const Nome: string);
begin
  PorNaFila('DELETE FROM postos WHERE nome = :nome', [Nome]);
end;

{ O escrivão }

procedure TEscrivao.Execute;
var
  Tarefa: TTarefa;
  Tem: Boolean;
begin
  while not Terminated do
  try
    if not FBanco.Connected then
      Abrir;

    EnterCriticalSection(Trava);
    try
      Tem := Length(Fila) > 0;
      if Tem then
        Tarefa := Fila[0];
    finally
      LeaveCriticalSection(Trava);
    end;

    if Tem then
    begin
      Executar(Tarefa);
      EnterCriticalSection(Trava);
      try
        Delete(Fila, 0, 1);        // só sai da fila depois de gravada
      finally
        LeaveCriticalSection(Trava);
      end;
    end
    else
    begin
      Executar(Conferir);          // nada a anotar: só confere se o banco continua aí
      Sleep(1000);
    end;
  except
    on E: Exception do
    begin
      if NoBanco <> '' then
        Dizer('Perdi o PostgreSQL. As anotações esperam na memória');
      MudarBanco('');
      try
        FBanco.Close(True);
      except
        // a conexão já estava perdida
      end;
      Sleep(2000);
    end;
  end;
end;

procedure TEscrivao.Abrir;
var
  I, Versao: Integer;
  Comando: TTarefa;
begin
  FBanco.Open;
  Comando.Valores := nil;
  for I := 0 to High(Montagem) do
  begin
    Comando.SQL := Montagem[I];
    Executar(Comando);
  end;
  if not FLido then
    Ler;
  FLido := True;
  Versao := StrToInt(FBanco.GetConnectionInfo(citServerVersionString));   // 170012 quer dizer 17.12
  MudarBanco(Format('PostgreSQL %d.%d', [Versao div 10000, Versao mod 10000]));
  Dizer('Diário aberto no ' + NoBanco);
end;

{ Traz do banco as últimas linhas e os serviços incluídos pela página. }
procedure TEscrivao.Ler;
var
  Consulta: TSQLQuery;
  Antigas: array of TLinha;
  Linha: TLinha;
begin
  Antigas := nil;
  Consulta := TSQLQuery.Create(nil);
  try
    Consulta.DataBase := FBanco;
    Consulta.Transaction := FTransacao;

    Consulta.SQL.Text := 'SELECT to_char(quando AT TIME ZONE ''UTC'', ''YYYY-MM-DD"T"HH24:MI:SS"Z"'') AS quando,' +
      ' posto, fato, segundos FROM diario ORDER BY id DESC LIMIT ' + IntToStr(NaPagina);
    Consulta.Open;
    while not Consulta.EOF do
    begin
      Linha.Quando := Consulta.FieldByName('quando').AsString;
      Linha.Posto := Consulta.FieldByName('posto').AsString;
      Linha.Fato := Consulta.FieldByName('fato').AsString;
      Linha.Segundos := Consulta.FieldByName('segundos').AsInteger;
      Insert(Linha, Antigas, Length(Antigas));
      Consulta.Next;
    end;
    Consulta.Close;

    Consulta.SQL.Text := 'SELECT nome, endereco FROM postos ORDER BY nome';
    Consulta.Open;
    while not Consulta.EOF do
    begin
      AoLembrar(Consulta.FieldByName('nome').AsString, Consulta.FieldByName('endereco').AsString);
      Consulta.Next;
    end;
    Consulta.Close;
    FTransacao.Commit;
  finally
    Consulta.Free;
  end;

  EnterCriticalSection(Trava);
  try
    for Linha in Antigas do
      if Length(Linhas) < NaPagina then
        Insert(Linha, Linhas, Length(Linhas));
  finally
    LeaveCriticalSection(Trava);
  end;
end;

procedure TEscrivao.Executar(const Tarefa: TTarefa);
var
  Comando: TSQLQuery;
  I: Integer;
begin
  Comando := TSQLQuery.Create(nil);
  try
    Comando.DataBase := FBanco;
    Comando.Transaction := FTransacao;
    Comando.SQL.Text := Tarefa.SQL;
    for I := 0 to High(Tarefa.Valores) do
      Comando.Params[I].AsString := Tarefa.Valores[I];
    Comando.ExecSQL;
    FTransacao.Commit;
  finally
    Comando.Free;
  end;
end;

{ O endereço do banco. No Docker, o nome do servidor é o nome do cartão no Malhiva.
  A senha não aparece aqui: a biblioteca do PostgreSQL lê sozinha a variável PGPASSWORD. }
procedure AbrirDiario;
var
  Escrivao: TEscrivao;
begin
  Escrivao := TEscrivao.Create(True);
  Escrivao.FBanco := TPQConnection.Create(nil);
  Escrivao.FBanco.HostName := 'postgres';
  Escrivao.FBanco.DatabaseName := 'app';
  Escrivao.FBanco.UserName := 'app';
  Escrivao.FBanco.CharSet := 'UTF8';
  Escrivao.FTransacao := TSQLTransaction.Create(nil);
  Escrivao.FBanco.Transaction := Escrivao.FTransacao;
  Escrivao.Start;
end;

function DiarioComoJSON: TJSONObject;
var
  Lista: TJSONArray;
  Linha: TLinha;
begin
  Lista := TJSONArray.Create;
  Result := TJSONObject.Create(['linhas', Lista]);
  EnterCriticalSection(Trava);
  try
    Result.Add('banco', NoBanco);
    for Linha in Linhas do
      Lista.Add(TJSONObject.Create(['quando', Linha.Quando, 'posto', Linha.Posto,
        'fato', Linha.Fato, 'segundos', Linha.Segundos]));
  finally
    LeaveCriticalSection(Trava);
  end;
end;

initialization
  InitCriticalSection(Trava);
finalization
  DoneCriticalSection(Trava);
end.
