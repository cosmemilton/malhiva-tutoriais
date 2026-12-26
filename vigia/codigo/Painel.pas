unit Painel;

// A página do Vigia e os três endereços que ela usa:
//
//   GET    /api/painel          como está cada serviço, e o diário
//   POST   /api/postos          inclui um serviço: {"nome": "GitHub", "endereco": "github.com:443"}
//   DELETE /api/postos?nome=X   tira o serviço da ronda

{$mode objfpc}{$H+}

interface

procedure AbrirPainel(Porta: Word);

implementation

uses
  Windows, Classes, SysUtils, httpdefs, fphttpserver, fpjson, jsonparser, Navio, Diario, Postos;

type
  TPainel = class(TFPHttpServer)
  protected
    procedure HandleRequest(var Pedido: TFPHTTPConnectionRequest;
      var Resposta: TFPHTTPConnectionResponse); override;
  end;

procedure Responder(Resposta: TResponse; Codigo: Integer; Dados: TJSONData);
begin
  try
    Resposta.Code := Codigo;
    Resposta.ContentType := 'application/json; charset=utf-8';
    Resposta.SetCustomHeader('Cache-Control', 'no-store');
    Resposta.Content := Dados.AsJSON;
  finally
    Dados.Free;
  end;
end;

procedure MandarPainel(Resposta: TResponse);
var
  Navio: TNavio;
begin
  Navio := OndeEstou;
  Responder(Resposta, 200, TJSONObject.Create([
    'navio', TJSONObject.Create(['nome', Navio.Nome, 'enxerga', Navio.Enxerga, 'wine', Navio.Wine]),
    'postos', PostosComoJSON,
    'diario', DiarioComoJSON]));
end;

procedure Incluir(Pedido: TRequest; Resposta: TResponse);
var
  Dados: TJSONData;
  Nome, Endereco, Erro: string;
begin
  Nome := '';
  Endereco := '';
  Dados := nil;
  try
    if Pedido.ContentType = 'application/json' then   // outro site não consegue mandar este tipo por você
      Dados := GetJSON(Pedido.Content);
    Nome := Trim((Dados as TJSONObject).Get('nome', ''));
    Endereco := Trim((Dados as TJSONObject).Get('endereco', ''));
  except
    // o pedido não veio como se esperava: segue com os campos vazios, e IncluirPosto explica
  end;
  Dados.Free;

  Erro := IncluirPosto(Nome, Endereco);
  if Erro = '' then
  begin
    LembrarPosto(Nome, Endereco);
    Responder(Resposta, 201, TJSONObject.Create(['nome', Nome]));
  end
  else
    Responder(Resposta, 400, TJSONObject.Create(['erro', Erro]));
end;

procedure Tirar(Pedido: TRequest; Resposta: TResponse);
var
  Nome: string;
begin
  Nome := Pedido.QueryFields.Values['nome'];
  if TirarPosto(Nome) then
  begin
    EsquecerPosto(Nome);
    Responder(Resposta, 200, TJSONObject.Create(['nome', Nome]));
  end
  else
    Responder(Resposta, 404, TJSONObject.Create(['erro', 'Esse serviço não está na ronda']));
end;

{ Os arquivos da página moram dentro do próprio Vigia.exe. Quem os põe lá é o Vigia.rc. }
procedure MandarArquivo(const Caminho: string; Resposta: TResponse);
var
  Nome: string;
begin
  Nome := Copy(Caminho, 2, MaxInt);
  if Nome = '' then
    Nome := 'index.html';

  if FindResource(HInstance, PChar(Nome), RT_RCDATA) = 0 then
  begin
    Resposta.Code := 404;
    Resposta.ContentType := 'text/plain; charset=utf-8';
    Resposta.Content := 'Não achei esta página';
    Exit;
  end;

  case ExtractFileExt(Nome) of
    '.html':  Resposta.ContentType := 'text/html; charset=utf-8';
    '.css':   Resposta.ContentType := 'text/css; charset=utf-8';
    '.js':    Resposta.ContentType := 'text/javascript; charset=utf-8';
    '.svg':   Resposta.ContentType := 'image/svg+xml';
  end;
  Resposta.ContentStream := TResourceStream.Create(HInstance, Nome, RT_RCDATA);
  Resposta.FreeContentStream := True;
  Resposta.SendContent;
end;

procedure TPainel.HandleRequest(var Pedido: TFPHTTPConnectionRequest;
  var Resposta: TFPHTTPConnectionResponse);
begin
  case Pedido.Method + ' ' + Pedido.PathInfo of
    'GET /api/painel':    MandarPainel(Resposta);
    'POST /api/postos':   Incluir(Pedido, Resposta);
    'DELETE /api/postos': Tirar(Pedido, Resposta);
  else
    MandarArquivo(Pedido.PathInfo, Resposta);
  end;
end;

procedure AbrirPainel(Porta: Word);
var
  Painel: TPainel;
begin
  Painel := TPainel.Create(nil);
  try
    Painel.Port := Porta;
    Painel.Threaded := True;     // cada pedido é atendido sem esperar o anterior

    // Num Windows de verdade, só este computador abre a página.
    // No contêiner é preciso aceitar quem vem de fora dele, senão a porta publicada não responde.
    if not OndeEstou.Wine then
      Painel.Address := '127.0.0.1';
    Painel.Active := True;
  finally
    Painel.Free;
  end;
end;

end.
