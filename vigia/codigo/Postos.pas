unit Postos;

{ Cada serviço vigiado é um posto, e cada posto tem o seu próprio vigia (uma thread).
  Assim, um serviço que demora a responder não atrasa a chamada dos outros. }

{$mode objfpc}{$H+}

interface

uses
  fpjson;

{ Põe um serviço na ronda. Devolve o que está errado no nome ou no endereço, ou vazio se deu certo. }
function IncluirPosto(Nome, Endereco: string): string;
function TirarPosto(const Nome: string): Boolean;
function PostosComoJSON: TJSONArray;

implementation

uses
  Windows, Classes, SysUtils, DateUtils, Math, ssockets, resolve, Navio, Diario;

const
  Intervalo   = 3000;   // uma chamada a cada 3 segundos
  Prazo       = 2000;   // quem demora mais que 2 segundos conta como sem resposta
  EsperaCurta = 200;    // quanto a chamada espera pela procura, se já conhece um endereço
  Lembradas   = 60;     // quantas chamadas a página mostra em volta da janela
  SemResposta = -1;

type
  { Descobre o endereço IP de um servidor pelo nome. Corre por fora porque pode demorar: se o serviço
    está parado, o Docker leva uns 10 segundos para responder que não encontrou. }
  TProcura = class(TThread)
  private
    FServidor, FNumero: string;
  protected
    procedure Execute; override;
  end;

  TPosto = class(TThread)
  private
    FNome, FServidor, FDesde: string;
    FPorta: Word;
    FNumero: string;             // o último endereço IP encontrado para o servidor
    FProcura: TProcura;          // a procura em andamento, se houver
    FCaiu: Boolean;
    FQueda: TDateTime;
    FFeitas: Int64;              // quantas chamadas já fez
    FChamadas: array of Int64;   // o tempo de cada chamada, em microssegundos
    procedure Procurar;
    function Chamar: Int64;
    procedure Guardar(Tempo: Int64);
    function ComoJSON: TJSONObject;
  protected
    procedure Execute; override;
  public
    destructor Destroy; override;
  end;

var
  Lista: TStringList;            // os postos, na ordem em que entraram
  Trava: TRTLCriticalSection;    // a página lê enquanto os vigias escrevem

procedure TProcura.Execute;
begin
  with THostResolver.Create(nil) do
  try
    if NameLookup(FServidor) then
      FNumero := AddressAsString;
  finally
    Free;
  end;
end;

{ Procura onde o serviço está agora, porque um site pode mudar de endereço.
  A chamada espera pouco: se a procura demorar, ela segue com o último endereço conhecido.
  Só espera até o prazo quando ainda não conhece nenhum. }
procedure TPosto.Procurar;
var
  Espera: Cardinal;
begin
  if FProcura = nil then
  begin
    FProcura := TProcura.Create(True);    // criada parada, para dar tempo de preencher
    FProcura.FServidor := FServidor;
    FProcura.Start;
  end;
  Espera := EsperaCurta;
  if FNumero = '' then
    Espera := Prazo;
  WaitForSingleObject(FProcura.Handle, Espera);
  if FProcura.Finished then
  begin
    if FProcura.FNumero <> '' then
      FNumero := FProcura.FNumero;
    FreeAndNil(FProcura);
  end;
end;

{ Bate na porta do serviço: abre uma conexão, fecha e devolve quanto tempo levou. }
function TPosto.Chamar: Int64;
var
  Passo, Inicio, Fim: Int64;
begin
  Procurar;
  if FNumero = '' then
    Exit(SemResposta);
  try
    QueryPerformanceFrequency(Passo);
    QueryPerformanceCounter(Inicio);
    TInetSocket.Create(FNumero, FPorta, Prazo).Free;
    QueryPerformanceCounter(Fim);
    Result := (Fim - Inicio) * 1000000 div Passo;
  except
    on ESocketError do
      Result := SemResposta;
  end;
end;

procedure TPosto.Execute;
var
  Comeco: Int64;
begin
  while not Terminated do
  begin
    Comeco := GetTickCount64;
    Guardar(Chamar);
    Sleep(Max(0, Comeco + Intervalo - GetTickCount64));
  end;
end;

destructor TPosto.Destroy;
begin
  FProcura.Free;    // se ainda estiver procurando, espera terminar
  inherited Destroy;
end;

procedure TPosto.Guardar(Tempo: Int64);
var
  Caiu, Mudou: Boolean;
begin
  Caiu := Tempo = SemResposta;
  EnterCriticalSection(Trava);
  try
    if Terminated then
      Exit;
    Mudou := Caiu <> FCaiu;
    if Mudou or (Length(FChamadas) = 0) then
      FDesde := Agora;
    FCaiu := Caiu;
    if Length(FChamadas) = Lembradas then
      Delete(FChamadas, 0, 1);
    Insert(Tempo, FChamadas, Length(FChamadas));
    Inc(FFeitas);
  finally
    LeaveCriticalSection(Trava);
  end;

  if Mudou and Caiu then
  begin
    FQueda := Now;
    Anotar(FNome, 'caiu', 0);
  end
  else if Mudou then
    Anotar(FNome, 'voltou', SecondsBetween(Now, FQueda));
end;

function TPosto.ComoJSON: TJSONObject;
var
  Chamadas: TJSONArray;
  Tempo: Int64;
  Situacao: string;
begin
  Chamadas := TJSONArray.Create;
  for Tempo in FChamadas do
    Chamadas.Add(Tempo);

  if Length(FChamadas) = 0 then
    Situacao := 'chamando'
  else if FCaiu then
    Situacao := 'tempestade'
  else
    Situacao := 'calmo';

  Result := TJSONObject.Create([
    'nome', FNome,
    'endereco', FServidor + ':' + IntToStr(FPorta),
    'situacao', Situacao,
    'desde', FDesde,
    'feitas', FFeitas,
    'chamadas', Chamadas]);
end;

function IncluirPosto(Nome, Endereco: string): string;
var
  Posto: TPosto;
  Servidor: string;
  Porta, DoisPontos: Integer;
begin
  Nome := Trim(Nome);
  Endereco := LowerCase(Trim(Endereco));

  // sem a porta, usa a dos sites. Aceita também o endereço copiado do navegador
  Porta := 443;
  if Pos('http://', Endereco) = 1 then
    Porta := 80;
  if Pos('://', Endereco) > 0 then
    Delete(Endereco, 1, Pos('://', Endereco) + 2);
  Endereco := Copy(Endereco, 1, Pos('/', Endereco + '/') - 1);

  DoisPontos := Pos(':', Endereco + ':');
  Servidor := Copy(Endereco, 1, DoisPontos - 1);
  if DoisPontos <= Length(Endereco) then
    Porta := StrToIntDef(Copy(Endereco, DoisPontos + 1, MaxInt), 0);

  if (Nome = '') or (Length(Nome) > 60) then
    Exit('O nome está vazio ou é comprido demais');
  if (Servidor = '') or (Length(Servidor) > 200) or (Pos(' ', Servidor) > 0) then
    Exit('O endereço precisa ser como github.com ou postgres:5432');
  if (Porta < 1) or (Porta > 65535) then
    Exit('A porta precisa ser um número de 1 a 65535');

  EnterCriticalSection(Trava);
  try
    if Lista.IndexOf(Nome) >= 0 then
      Exit('Já existe uma janela com esse nome');
    Posto := TPosto.Create(True);    // criado parado, para dar tempo de preencher
    Posto.FNome := Nome;
    Posto.FServidor := Servidor;
    Posto.FPorta := Porta;
    Posto.FreeOnTerminate := True;
    Lista.AddObject(Nome, Posto);
  finally
    LeaveCriticalSection(Trava);
  end;
  Dizer('De olho em ' + Nome + ' (' + Servidor + ':' + IntToStr(Porta) + ')');
  Posto.Start;
  Result := '';
end;

function TirarPosto(const Nome: string): Boolean;
var
  I: Integer;
begin
  EnterCriticalSection(Trava);
  try
    I := Lista.IndexOf(Nome);
    Result := I >= 0;
    if Result then
    begin
      TPosto(Lista.Objects[I]).Terminate;   // ele sai sozinho depois da chamada em que estiver
      Lista.Delete(I);
    end;
  finally
    LeaveCriticalSection(Trava);
  end;
end;

function PostosComoJSON: TJSONArray;
var
  I: Integer;
begin
  Result := TJSONArray.Create;
  EnterCriticalSection(Trava);
  try
    for I := 0 to Lista.Count - 1 do
      Result.Add(TPosto(Lista.Objects[I]).ComoJSON);
  finally
    LeaveCriticalSection(Trava);
  end;
end;

initialization
  InitCriticalSection(Trava);
  Lista := TStringList.Create;
finalization
  DoneCriticalSection(Trava);
end.
