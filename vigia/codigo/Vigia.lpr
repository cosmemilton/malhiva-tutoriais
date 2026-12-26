program Vigia;

{ O Vigia fica de olho nos seus serviços.

  De tempos em tempos ele chama cada um da lista. Quem responde aparece na página como mar calmo.
  Quem não responde vira tempestade, e o Vigia anota no diário a hora em que caiu e a hora em que voltou.

  Uso: Vigia.exe "Banco=postgres:5432" "GitHub=github.com:443" }

{$mode objfpc}{$H+}
{$apptype console}
{$R Vigia.rc}

uses
  SysUtils, ssockets, Navio, Diario, Postos, Painel;

const
  Porta = 8050;

var
  Texto, Erro: string;
  Igual: Integer;
begin
  Dizer('Vigia, programa de Windows 64 bits');
  Dizer('Estou no ' + OndeEstou.Nome);
  Anotar('Vigia', 'assumiu', 0);

  for Texto in Argumentos do
  begin
    Igual := Pos('=', Texto + '=');
    Erro := IncluirPosto(Copy(Texto, 1, Igual - 1), Copy(Texto, Igual + 1, MaxInt));
    if Erro <> '' then
      Dizer('Não incluí "' + Texto + '". ' + Erro);
  end;

  if Length(Argumentos) = 0 then     // aberto com dois cliques: começa com dois sites conhecidos
  begin
    IncluirPosto('Malhiva', 'malhiva.com.br');
    IncluirPosto('GitHub', 'github.com');
  end;

  AoLembrar := @IncluirPosto;        // o que foi incluído pela página volta junto com o diário
  AbrirDiario;

  try
    Dizer('Página em http://localhost:' + IntToStr(Porta));
    AbrirPainel(Porta);              // fica aqui, atendendo a página, até o programa ser fechado
  except
    on ESocketError do
    begin
      Dizer('A porta ' + IntToStr(Porta) + ' já está em uso por outro programa. Aperte Enter para sair.');
      ReadLn;
      ExitCode := 1;
    end;
  end;
end.
