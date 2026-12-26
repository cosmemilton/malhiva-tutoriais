import { pintar } from './mar.js';

const $ = (busca, onde = document) => onde.querySelector(busca);
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const janelas = new Map();      // nome do serviço -> a janela dele na tela
let ultimaLinha = null;         // a linha mais nova do diário que já está na tela

// ---- uma janela -----------------------------------------------------------------------------

class Janela {
  constructor(posto) {
    this.tela = $('#modelo').content.firstElementChild.cloneNode(true);
    this.canvas = $('canvas', this.tela);
    this.semente = [...posto.nome].reduce((s, letra) => (s * 31 + letra.codePointAt(0)) % 997, 7);
    this.mau = posto.situacao === 'tempestade' ? 1 : 0;   // de 0 (calmo) a 1 (tempestade)
    this.nevoa = 1;                                       // a névoa cobre o vidro até a primeira resposta
    $('.placa', this.tela).textContent = posto.nome;
    $('.endereco', this.tela).textContent = posto.endereco;
    $('.tirar', this.tela).setAttribute('aria-label', 'Fechar a janela de ' + posto.nome);
    $('.tirar', this.tela).onclick = () => tirar(posto.nome);
    $('.parafusos', this.tela).innerHTML = Array.from({ length: 8 }, (_, i) =>
      `<g transform="rotate(${i * 45 + 22.5}) translate(0 -92.5)"><circle r="3.5"/><path d="M-2 -1.5L2 1.5"/></g>`).join('');
  }

  atualizar(posto) {
    this.posto = posto;
    this.tela.className = 'janela ' + posto.situacao;
    $('.resposta', this.tela).textContent = this.resposta();

    // cada chamada tem um lugar fixo em volta do vidro, como os segundos de um relógio
    const primeira = posto.feitas - posto.chamadas.length;
    $('.chamadas', this.tela).innerHTML = posto.chamadas.map((tempo, i) => {
      const falhou = tempo < 0;
      const tamanho = falhou ? 8 : 1.5 + 1.25 * Math.log10(1 + tempo / 100);
      const nitidez = 0.3 + 0.7 * ((i + 1) / posto.chamadas.length) ** 2;
      return `<line class="${falhou ? 'falhou' : ''}" y1="-75.8" y2="${-75.8 - tamanho}"
        opacity="${falhou ? 1 : nitidez}" transform="rotate(${((primeira + i) % 60) * 6})"/>`;
    }).join('');
  }

  resposta() {
    const { situacao, chamadas, desde } = this.posto;
    if (situacao === 'chamando') return 'Chamando…';
    if (situacao === 'tempestade') return 'Sem resposta há ' + duracao((Date.now() - new Date(desde)) / 1000);
    const ms = chamadas.at(-1) / 1000;
    return `Respondeu em ${ms.toLocaleString('pt-BR', { maximumFractionDigits: ms < 10 ? 1 : 0 })} ms`;
  }

  // sem contato com o programa, a última resposta já é notícia velha
  calar() {
    this.tela.className = 'janela';
    $('.resposta', this.tela).textContent = 'Sem notícia';
  }

  // o tempo não muda de repente: vai virando aos poucos
  pintar(agora, passou) {
    const lado = Math.round(this.canvas.clientWidth * devicePixelRatio);
    if (!lado) return;
    if (this.canvas.width !== lado) this.canvas.width = this.canvas.height = lado;
    const aos = quieto.matches ? 1 : 1 - Math.exp(-passou * 1.7);
    this.mau += ((this.posto.situacao === 'tempestade' ? 1 : 0) - this.mau) * aos;
    this.nevoa += ((this.posto.situacao === 'chamando' || semContato ? 1 : 0) - this.nevoa) * aos;
    const redondo = (v) => (v < 0.004 ? 0 : v > 0.996 ? 1 : v);
    pintar(this.canvas.getContext('2d'), lado, agora, { mau: redondo(this.mau), nevoa: redondo(this.nevoa), semente: this.semente });
  }
}

// ---- o painel inteiro -----------------------------------------------------------------------

let semContato = false;

function mostrar({ navio, postos, diario }) {
  $('#chapa').hidden = false;
  $('#navio').textContent = navio.nome;
  $('#enxerga').textContent = navio.wine ? `Para ele, isto é um ${navio.enxerga}` : 'O sistema para o qual ele foi feito';

  for (const [nome, janela] of janelas) {
    if (postos.some((p) => p.nome === nome)) continue;
    janela.tela.remove();
    janelas.delete(nome);
  }
  for (const posto of postos) {
    if (!janelas.has(posto.nome)) {
      janelas.set(posto.nome, new Janela(posto));
      $('#abrir').before(janelas.get(posto.nome).tela);
    }
    janelas.get(posto.nome).atualizar(posto);
  }

  const caidos = postos.filter((p) => p.situacao === 'tempestade').map((p) => p.nome);
  avisar(frase(postos, caidos));
  document.title = caidos.length ? `(${caidos.length}) Vigia` : 'Vigia';
  mostrarDiario(diario);
}

function frase(postos, caidos) {
  if (!postos.length) return 'Nenhuma janela aberta.';
  if (caidos.length === 1) return `Tempestade: ${caidos[0]} não responde.`;
  if (caidos.length) return `Tempestade em ${caidos.length} janelas: ${new Intl.ListFormat('pt-BR').format(caidos)}.`;
  if (postos.some((p) => p.situacao === 'chamando')) return 'Chamando os serviços…';
  return postos.length === 1 ? `Mar calmo. ${postos[0].nome} está respondendo.` : `Mar calmo. Os ${postos.length} serviços estão respondendo.`;
}

const avisar = (texto) => {
  if ($('#situacao').textContent !== texto) $('#situacao').textContent = texto;
};

function mostrarDiario({ banco, linhas }) {
  $('#banco').textContent = banco ? `Guardado no ${banco}` : 'Só na memória, sem o PostgreSQL';
  const chave = (l) => l && l.quando + l.posto + l.fato;
  if (chave(linhas[0]) === ultimaLinha && $('#linhas').childElementCount === linhas.length) return;

  const novas = ultimaLinha ? linhas.findIndex((l) => chave(l) === ultimaLinha) : 0;
  $('#linhas').replaceChildren(...linhas.map((linha, i) => {
    const item = document.createElement('li');
    const quando = new Date(linha.quando);
    const deHoje = quando.toDateString() === new Date().toDateString();
    item.className = linha.fato + (i < novas ? ' chegou' : '') + (deHoje ? '' : ' antiga');
    const hora = document.createElement('time');
    hora.dateTime = linha.quando;
    hora.title = quando.toLocaleString('pt-BR');
    hora.textContent = quando.toLocaleString('pt-BR', deHoje
      ? { timeStyle: 'medium' }
      : { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');
    const texto = document.createElement('span');
    texto.textContent = {
      assumiu: 'O Vigia assumiu o posto',
      caiu: `${linha.posto} parou de responder`,
      voltou: `${linha.posto} voltou, depois de ${duracao(linha.segundos)}`,
    }[linha.fato];
    item.append(hora, texto);
    return item;
  }));
  ultimaLinha = chave(linhas[0]);
}

function duracao(segundos) {
  const s = Math.max(1, Math.round(segundos));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min` + (s % 60 ? ` ${s % 60} s` : '');
  if (s < 86400) return `${Math.floor(s / 3600)} h` + (Math.floor(s / 60) % 60 ? ` ${Math.floor(s / 60) % 60} min` : '');
  return `${Math.floor(s / 86400)} d ${Math.floor(s / 3600) % 24} h`;
}

// ---- conversa com o programa ----------------------------------------------------------------

async function olhar() {
  try {
    const resposta = await fetch('/api/painel');
    if (!resposta.ok) throw new Error(resposta.status);
    const painel = await resposta.json();
    semContato = false;
    mostrar(painel);
  } catch {
    semContato = true;
    avisar('Perdi contato com o Vigia.exe. Tentando de novo…');
    for (const janela of janelas.values()) janela.calar();
  }
}

async function tirar(nome) {
  await fetch('/api/postos?nome=' + encodeURIComponent(nome), { method: 'DELETE' }).catch(() => {});
  olhar();
}

const nova = $('#nova');
$('#abrir').onclick = () => {
  $('form', nova).reset();
  $('.erro', nova).textContent = '';
  nova.showModal();
};
$('[value=cancelar]', nova).onclick = () => nova.close();
$('form', nova).onsubmit = async (evento) => {
  evento.preventDefault();
  try {
    const resposta = await fetch('/api/postos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(evento.target))),
    });
    if (!resposta.ok) throw new Error((await resposta.json()).erro);
    nova.close();
    olhar();
  } catch (erro) {
    $('.erro', nova).textContent = erro.message;
  }
};

// ---- o relógio da página --------------------------------------------------------------------

let antes = 0;
function quadro(agora) {
  if (agora - antes > 30) {       // uns 30 quadros por segundo bastam para o mar
    const passou = Math.min(0.1, (agora - antes) / 1000);
    antes = agora;
    for (const janela of janelas.values()) janela.pintar(quieto.matches ? 40 : agora / 1000, passou);
  }
  requestAnimationFrame(quadro);
}

olhar();
setInterval(olhar, 1000);
requestAnimationFrame(quadro);
