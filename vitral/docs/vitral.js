// A página conversa com a API como qualquer outro programa faria: com fetch.
const API = 'http://localhost:8000';

const achar = (seletor, onde = document) => onde.querySelector(seletor);
const espera = (ms) => new Promise((acorda) => setTimeout(acorda, ms));
const emSegundos = (ms, casas = 2) => (ms / 1000).toFixed(casas).replace('.', ',') + ' s';

async function chamar(caminho, opcoes, anotar = () => {}) {
  const resposta = await fetch(API + caminho, opcoes).catch(() => {
    throw new Error(`A API não respondeu em ${API}. Veja com "docker compose ps" se ela está no ar.`);
  });
  if (!resposta.ok) {
    const { detail } = await resposta.json().catch(() => ({}));
    throw new Error(typeof detail === 'string' ? detail : 'Use um nome de até 40 letras.');
  }
  const imagem = caminho.endsWith('.png');
  const conteudo = imagem ? await resposta.blob() : await resposta.json();
  anotar(opcoes?.method ?? 'GET', caminho, resposta.status, conteudo);
  return conteudo;
}

/** Pede um vitral, acompanha a fila e baixa a imagem. É o caminho completo, com as três rotas. */
async function pedirVitral(nome, avisar, anotar) {
  const inicio = performance.now();
  let pedido = await chamar('/vitrais', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome }),
  }, anotar);
  const doCache = pedido.origem === 'cache';
  avisar(pedido);
  while (pedido.estado !== 'pronto') {
    await espera(200);
    pedido = await chamar('/vitrais/' + pedido.id, undefined, anotar);
    avisar(pedido);
  }
  const vidro = new Image();
  vidro.src = URL.createObjectURL(await chamar(pedido.imagem, undefined, anotar));
  await vidro.decode();
  return { ...pedido, doCache, vidro, ms: performance.now() - inicio };
}

// ---------------------------------------------------------------- a janela

/** A janela apagada: só o chumbo, à espera da luz. */
function apagada() {
  const volta = (n, giro, forma) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(i * 360) / n + giro})">${forma}</g>`).join('');
  const linhas = '<circle r="98"/><circle r="88"/><circle r="17"/><circle r="8"/>' +
    volta(12, 0, '<path d="M0-22C-4-31-12-42-12-51a12 12 0 0 1 24 0c0 9-8 20-12 29z"/><path d="M0-32c-2-6-6-12-6-19a6 6 0 0 1 12 0c0 7-4 13-6 19z"/><circle cy="-79" r="7"/>') +
    volta(12, 15, '<circle cy="-71" r="13"/><circle cy="-71" r="6"/><circle cy="-51" r="4"/>') +
    volta(36, 5, '<path d="M0-88v-10"/>');
  return ['chumbo', 'faisca'].map((classe) => `<svg class="${classe}" viewBox="-100 -100 200 200" aria-hidden="true">${linhas}</svg>`).join('');
}

function acender(janela, vidro, nome) {
  janela.querySelectorAll('.vidro').forEach((antigo) => antigo.remove());
  vidro.className = 'vidro';
  vidro.alt = 'Vitral de ' + nome;
  janela.append(vidro);
  janela.dataset.estado = 'pronta';
}

// ---------------------------------------------------------------- pedir um vitral

const janela = achar('.abertura .janela');
const andamento = achar('.andamento');
const chamadas = achar('.chamadas');
janela.innerHTML = apagada();

function anotar(metodo, caminho, codigo, conteudo) {
  const estado = conteudo instanceof Blob ? (conteudo.size / 1e6).toFixed(1).replace('.', ',') + ' MB'
    : conteudo.origem === 'cache' ? 'pronto, do cache' : conteudo.estado;
  const chave = metodo + caminho + estado;
  const ultima = chamadas.lastElementChild;
  if (ultima?.dataset.chave === chave) {
    const vezes = ultima.lastChild.dataset;
    vezes.vezes = Number(vezes.vezes ?? 1) + 1;
    return;
  }
  const linha = document.createElement('li');
  linha.dataset.chave = chave;
  linha.append(...[['b', metodo], ['span', caminho], ['i', codigo], ['em', estado]].map(([tipo, texto]) => {
    const parte = document.createElement(tipo);
    parte.textContent = texto;
    return parte;
  }));
  linha.firstChild.className = metodo.toLowerCase();
  chamadas.append(linha);
}

achar('.pedido').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const botao = achar('button', evento.target);
  const [numero, legenda] = achar('.tempo').children;
  const nome = evento.target.nome.value.trim();
  const relogio = performance.now();
  botao.disabled = true;
  chamadas.replaceChildren();
  numero.textContent = '';
  legenda.textContent = '';
  const passar = setInterval(() => (numero.textContent = emSegundos(performance.now() - relogio)), 50);
  try {
    const vitral = await pedirVitral(nome, ({ estado }) => {
      andamento.dataset.estado = estado;
      if (estado !== 'pronto') janela.dataset.estado = estado === 'desenhando' ? 'desenhando' : 'fila';
    }, anotar);
    numero.textContent = emSegundos(vitral.ms);
    legenda.textContent = vitral.doCache ? 'direto do cache, sem desenhar de novo' : 'desenhado agora por ' + vitral.desenhista;
    acender(janela, vitral.vidro, nome);
    clarear(vitral.vidro.src);
    exemplos({ nome, id: vitral.id });
  } catch (erro) {
    andamento.dataset.estado = 'erro';
    janela.dataset.estado = 'vazia';
    numero.textContent = '';
    legenda.textContent = erro.message;
  } finally {
    clearInterval(passar);
    botao.disabled = false;
  }
});

/** A luz do vitral colore a página, como faria com o chão da igreja. */
function clarear(endereco) {
  const clarao = achar('.clarao');
  const luz = new Image();
  luz.src = endereco;
  clarao.append(luz);
  luz.addEventListener('animationend', () => {
    while (clarao.firstChild !== luz) clarao.firstChild.remove();
  });
}

// ---------------------------------------------------------------- os exemplos

const EXEMPLOS = {
  curl: {
    pedir: ({ nome }) => `curl -X POST ${API}/vitrais \\\n  -H "Content-Type: application/json" \\\n  -d '{"nome": "${nome}"}'`,
    acompanhar: ({ id }) => `curl ${API}/vitrais/${id}`,
    baixar: ({ id }) => `curl ${API}/vitrais/${id}.png -o ${id}.png`,
  },
  JavaScript: {
    pedir: ({ nome }) => `const resposta = await fetch("${API}/vitrais", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify({ nome: "${nome}" }),\n});\nconst pedido = await resposta.json();`,
    acompanhar: ({ id }) => `const resposta = await fetch("${API}/vitrais/${id}");\nconst pedido = await resposta.json();`,
    baixar: ({ id }) => `const resposta = await fetch("${API}/vitrais/${id}.png");\nimagem.src = URL.createObjectURL(await resposta.blob());`,
  },
  Python: {
    pedir: ({ nome }) => `import requests\n\npedido = requests.post(\n    "${API}/vitrais",\n    json={"nome": "${nome}"},\n).json()`,
    acompanhar: ({ id }) => `pedido = requests.get("${API}/vitrais/${id}").json()`,
    baixar: ({ id }) => `imagem = requests.get("${API}/vitrais/${id}.png").content\nopen("${id}.png", "wb").write(imagem)`,
  },
};
const RESPOSTAS = {
  pedir: ({ id }) => ({ id, estado: 'na fila' }),
  acompanhar: ({ id, nome }) => ({ id, nome, estado: 'pronto', desenhista: 'a1b2c3d4e5f6', segundos: 2.1, imagem: `/vitrais/${id}.png` }),
};
let linguagem = 'curl';
let atual = { nome: 'Marina', id: 'marina' };

function exemplos(vitral = atual) {
  atual = vitral;
  // Um nome com aspas não pode quebrar o código do exemplo.
  const seguro = { ...vitral, nome: vitral.nome.replace(/["\\']/g, '') };
  for (const quadro of document.querySelectorAll('[data-exemplo]')) {
    const { exemplo } = quadro.dataset;
    const resposta = RESPOSTAS[exemplo] && JSON.stringify(RESPOSTAS[exemplo](seguro), null, 2);
    quadro.replaceChildren(trecho('ida', EXEMPLOS[linguagem][exemplo](seguro)), ...(resposta ? [trecho('volta', resposta)] : []));
  }
  for (const botao of achar('.linguagens').children) botao.setAttribute('aria-pressed', botao.textContent === linguagem);
}

function trecho(tipo, texto) {
  const codigo = document.createElement('code');
  codigo.className = tipo;
  // Os textos entre aspas ganham cor. Os nomes dos campos, que vêm antes de dois-pontos, não.
  for (const parte of texto.split(/("[^"\n]*":?|'[^'\n]*')/)) {
    const pedaco = document.createElement('span');
    if (/^["'].*["']$/.test(parte)) pedaco.className = 'texto';
    pedaco.textContent = parte;
    codigo.append(pedaco);
  }
  return codigo;
}

for (const nome of Object.keys(EXEMPLOS)) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.textContent = nome;
  botao.addEventListener('click', () => { linguagem = nome; exemplos(); });
  achar('.linguagens').append(botao);
}
exemplos();

// ---------------------------------------------------------------- a fila cheia

const TURMAS = [
  ['Alice', 'Bento', 'Cecília', 'Davi', 'Elisa', 'Francisco', 'Gabriela', 'Heitor', 'Isabela', 'João', 'Kátia', 'Luna'],
  ['Miguel', 'Nina', 'Otávio', 'Pérola', 'Quim', 'Rosa', 'Samuel', 'Teresa', 'Ulisses', 'Violeta', 'Wagner', 'Yara'],
  ['Aurora', 'Bernardo', 'Clara', 'Dante', 'Estela', 'Félix', 'Gael', 'Helena', 'Iris', 'Joaquim', 'Lia', 'Maya'],
  ['Antônia', 'Caio', 'Lívia', 'Nicolau', 'Olívia', 'Pedro', 'Raul', 'Sofia', 'Theo', 'Tomás', 'Valentina', 'Zeca'],
];
let turma = 0;
const painel = achar('.painel');

function montarPainel(nomes) {
  painel.replaceChildren(...nomes.map((nome) => {
    const quadro = document.createElement('figure');
    quadro.className = 'janela';
    quadro.dataset.estado = 'vazia';
    quadro.innerHTML = apagada() + '<figcaption><b></b> <span></span></figcaption>';
    achar('b', quadro).textContent = nome;
    return quadro;
  }));
}
montarPainel(TURMAS[0]);

achar('.fila button').addEventListener('click', async ({ target: botao }) => {
  const nomes = TURMAS[turma++ % TURMAS.length];
  const [numero, legenda] = achar('.placar').children;
  const desenhistas = new Set();
  const relogio = performance.now();
  let prontos = 0;
  botao.disabled = true;
  montarPainel(nomes);
  const contar = () => (legenda.textContent = `${prontos} de ${nomes.length} prontos`);
  contar();
  const passar = setInterval(() => (numero.textContent = emSegundos(performance.now() - relogio, 1)), 100);
  try {
    await Promise.all(nomes.map(async (nome, i) => {
      const quadro = painel.children[i];
      await espera(i * 50); // um pedido atrás do outro, para a fila seguir a ordem da tela
      const vitral = await pedirVitral(nome, ({ estado }) => {
        if (estado !== 'pronto') quadro.dataset.estado = estado === 'desenhando' ? 'desenhando' : 'fila';
      });
      acender(quadro, vitral.vidro, nome);
      achar('span', quadro).textContent = emSegundos(vitral.ms, 1);
      if (!vitral.doCache) desenhistas.add(vitral.desenhista);
      prontos++;
      contar();
    }));
    const quem = desenhistas.size === 0 ? 'tudo veio do cache' : desenhistas.size === 1 ? '1 desenhista' : desenhistas.size + ' desenhistas';
    legenda.textContent = `${nomes.length} vitrais, ${quem}`;
  } catch (erro) {
    legenda.textContent = erro.message;
  } finally {
    clearInterval(passar);
    numero.textContent = emSegundos(performance.now() - relogio, 1);
    botao.disabled = false;
  }
});

// ---------------------------------------------------------------- a API está no ar?

const saude = achar('.saude');
async function conferir() {
  const noAr = await fetch(API + '/saude').then((r) => r.ok, () => false);
  saude.dataset.noAr = noAr;
  achar('span', saude).textContent = noAr ? 'API no ar em ' + API.replace('http://', '') : 'API fora do ar';
}
conferir();
setInterval(conferir, 5000);
