unit Navio;

{ Em que navio o Vigia está: num Windows de verdade ou num Linux, com o Wine.
  Ele trabalha igual nos dois. Isto aqui só serve para ele poder contar. }

{$mode objfpc}{$H+}

interface

uses
  SysUtils;

type
  TNavio = record
    Nome: string;      // onde ele está de verdade
    Enxerga: string;   // o Windows que ele enxerga
    Wine: Boolean;
  end;

function OndeEstou: TNavio;

{ O que foi escrito depois do nome do programa, com os acentos certos. }
function Argumentos: TStringArray;

{ Escreve uma linha no console. No Docker, é o que aparece no log do contêiner. }
procedure Dizer(const Texto: string);

{ A hora de agora no padrão que a página e o banco entendem, sempre em UTC. }
function Agora: string;

implementation

uses
  Windows, ShellApi, DateUtils;

type
  TVersaoDoWindows = function(var Info: OSVERSIONINFOW): LongInt; stdcall;
  TVersaoDoWine = function: PAnsiChar; cdecl;

var
  Console: TRTLCriticalSection;

{ O Wine tem uma função a mais nesta DLL, que o Windows não tem. É assim que dá para saber. }
function Procurar(const Funcao: string): Pointer;
begin
  Result := GetProcAddress(GetModuleHandle('ntdll.dll'), PChar(Funcao));
end;

function NomeDoWindows: string;
var
  Info: OSVERSIONINFOW;
begin
  Info := Default(OSVERSIONINFOW);
  Info.dwOSVersionInfoSize := SizeOf(Info);
  TVersaoDoWindows(Procurar('RtlGetVersion'))(Info);

  // por dentro, o Windows usa outros números: o 7 é o 6.1, e o 11 é o 10.0 com compilação mais alta
  case Info.dwMajorVersion * 10 + Info.dwMinorVersion of
    61: Result := 'Windows 7';
    62: Result := 'Windows 8';
    63: Result := 'Windows 8.1';
  else
    if Info.dwBuildNumber >= 22000 then
      Result := 'Windows 11'
    else
      Result := 'Windows 10';
  end;
end;

function OndeEstou: TNavio;
var
  Versao: Pointer;
begin
  Result.Enxerga := NomeDoWindows;
  Versao := Procurar('wine_get_version');
  Result.Wine := Versao <> nil;
  if Result.Wine then
    Result.Nome := 'Linux, com Wine ' + TVersaoDoWine(Versao)()
  else
    Result.Nome := Result.Enxerga;
end;

function Argumentos: TStringArray;
var
  Partes: PPWideChar;
  Quantas, I: LongInt;
begin
  Partes := CommandLineToArgvW(GetCommandLineW, @Quantas);
  Result := nil;
  SetLength(Result, Quantas - 1);
  for I := 1 to Quantas - 1 do
    Result[I - 1] := UTF8Encode(UnicodeString(Partes[I]));
end;

procedure Dizer(const Texto: string);
var
  Linha: string;
  Escritos: DWORD;
begin
  Linha := Texto + LineEnding;
  Escritos := 0;
  EnterCriticalSection(Console);
  try
    WriteFile(GetStdHandle(STD_OUTPUT_HANDLE), Linha[1], Length(Linha), Escritos, nil);
  finally
    LeaveCriticalSection(Console);
  end;
end;

function Agora: string;
begin
  Result := FormatDateTime('yyyy-mm-dd"T"hh:nn:ss"Z"', LocalTimeToUniversal(Now));
end;

initialization
  InitCriticalSection(Console);
  SetMultiByteConversionCodePage(CP_UTF8);   // todo texto do programa é UTF-8
  SetConsoleOutputCP(CP_UTF8);               // e o do console também
finalization
  DoneCriticalSection(Console);
end.
