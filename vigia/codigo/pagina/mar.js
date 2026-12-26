// O mar que aparece em cada janela.
//
// pintar() desenha um quadro. Ela só depende dos números que recebe, então o mesmo instante sempre
// sai igual. `mau` vai de 0 (mar calmo) a 1 (tempestade) e `nevoa` cobre tudo enquanto não há resposta.

const CEU = [
  // calmo             tempestade
  [[116, 186, 201], [19, 26, 38]],    // no alto
  [[190, 218, 205], [48, 58, 70]],    // no meio
  [[250, 226, 172], [92, 98, 101]],   // no horizonte
];
const AGUA = [
  [[116, 178, 176], [70, 92, 96]],    // ao longe
  [[72, 150, 158], [48, 74, 82]],
  [[42, 120, 135], [32, 57, 68]],
  [[24, 90, 110], [20, 41, 54]],
  [[14, 62, 84], [11, 27, 39]],       // perto da janela
];

const entre = (a, b, p) => a + (b - a) * p;
const cor = ([bom, ruim], p, a = 1) =>
  `rgba(${bom.map((v, i) => Math.round(entre(v, ruim[i], p))).join(',')},${a})`;

// um número entre 0 e 1 que parece sorteado, mas é sempre o mesmo para a mesma entrada
const sorte = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function pintar(c, L, t, { mau, nevoa, semente }) {
  const horizonte = L * 0.5;
  c.clearRect(0, 0, L, L);

  // céu
  const ceu = c.createLinearGradient(0, 0, 0, horizonte);
  ceu.addColorStop(0, cor(CEU[0], mau));
  ceu.addColorStop(0.6, cor(CEU[1], mau));
  ceu.addColorStop(1, cor(CEU[2], mau));
  c.fillStyle = ceu;
  c.fillRect(0, 0, L, horizonte + L * 0.05);

  const solX = L * (0.3 + 0.4 * sorte(semente));
  const solY = horizonte - L * 0.1;
  pintarSol(c, L, solX, solY, 1 - mau);
  pintarNuvens(c, L, t, mau, semente);
  if (mau > 0.4) pintarRaio(c, L, horizonte, t, (mau - 0.4) / 0.6, semente);

  // ondas, da mais distante para a mais próxima
  for (let i = 0; i < AGUA.length; i++) {
    const base = horizonte + L * 0.1 * i + (i ? L * 0.02 : 0);
    const onda = (x) => alturaDaOnda(x / L, t, i, mau, semente) * L;
    if (i === 2 && mau < 1) pintarBarco(c, L, t, base, onda, mau, semente);

    const crista = [];
    for (let x = 0; x <= L + 4; x += 4) crista.push([x, base + onda(x)]);
    c.beginPath();
    c.moveTo(0, L);
    for (const [x, y] of crista) c.lineTo(x, y);
    c.lineTo(L, L);
    c.fillStyle = cor(AGUA[i], mau);
    c.fill();

    // no mar calmo, um fio de luz; na tempestade, espuma que engrossa onde a onda é mais alta
    c.beginPath();
    for (const [x, y] of crista) c.lineTo(x, y);
    for (const [x, y] of crista.reverse()) {
      const alta = Math.max(0, (base - y) / (L * (0.02 + i * 0.02)));
      c.lineTo(x, y + L * (0.004 + mau * (0.002 + 0.012 * (0.5 + i * 0.35) * alta * alta)));
    }
    c.fillStyle = `rgba(236,246,246,${entre(0.17, 0.2 + 0.13 * i, mau)})`;
    c.fill();

    if (i < 4 && mau < 1) pintarReflexo(c, L, t, solX, base, i, 1 - mau, semente);
  }

  if (mau > 0) pintarChuva(c, L, t, mau, semente);
  if (nevoa > 0) pintarNevoa(c, L, t, nevoa);
}

// Ondas redondas quando o mar está calmo e pontudas quando está bravo.
function alturaDaOnda(x, t, i, mau, semente) {
  const fase = semente * 9 + i * 2.1;
  const passo = entre(0.45, 1.5, mau) * (1 + i * 0.12);
  const a = Math.sin(x * (15 - i * 2.4) + t * passo + fase);
  const b = Math.sin(x * (27 - i * 3) - t * passo * 0.7 + fase * 1.7);
  const calma = (a * 0.65 + b * 0.35) * (0.004 + i * 0.0022);
  const pico = 1 - Math.abs(Math.sin(x * (7.5 - i * 0.9) + t * passo * 0.8 + fase));
  const brava = -(pico * pico * 1.3 - 0.4 + b * 0.2) * (0.022 + i * 0.022);
  return entre(calma, brava, mau);
}

function pintarSol(c, L, x, y, forca) {
  if (forca <= 0) return;
  const halo = c.createRadialGradient(x, y, 0, x, y, L * 0.42);
  halo.addColorStop(0, `rgba(255,244,205,${0.85 * forca})`);
  halo.addColorStop(0.3, `rgba(255,232,172,${0.35 * forca})`);
  halo.addColorStop(1, 'rgba(255,232,172,0)');
  c.fillStyle = halo;
  c.fillRect(0, 0, L, L);
  c.beginPath();
  c.arc(x, y, L * 0.062, 0, 7);
  c.fillStyle = `rgba(255,250,228,${forca})`;
  c.fill();
}

// Nuvens finas no tempo bom. No tempo ruim, um teto escuro que desce e anda depressa.
function pintarNuvens(c, L, t, mau, semente) {
  for (let i = 0; i < 4; i++) {
    const anda = (sorte(semente + i * 3.3) * 1.6 + t * (0.006 + i * 0.002)) % 1.6;
    const x = (anda - 0.3) * L;
    const y = L * (0.1 + 0.085 * i);
    const larga = L * (0.11 + 0.1 * sorte(semente * 2 + i));
    c.fillStyle = `rgba(255,252,240,${(0.62 - i * 0.1) * (1 - mau)})`;
    for (const [dx, dy, r] of [[-0.5, 0, 0.75], [0.1, -0.12, 1], [0.7, 0.03, 0.6]]) {
      c.beginPath();
      c.ellipse(x + dx * larga, y + dy * larga, larga * r, L * 0.017 * r, 0, 0, 7);
      c.fill();
    }
  }
  if (mau <= 0) return;
  for (let i = 0; i < 16; i++) {
    const fundo = i < 8;
    const anda = (sorte(semente + i * 7.7) * 1.8 + t * (fundo ? 0.02 : 0.045)) % 1.8;
    const x = (anda - 0.4) * L;
    const y = L * ((fundo ? 0.2 : 0.05) + 0.07 * sorte(i + semente * 5)) - (1 - mau) * L * 0.4;
    const r = L * (0.13 + 0.09 * sorte(i * 1.9 + semente));
    c.beginPath();
    c.ellipse(x, y, r * 1.35, r * 0.72, 0, 0, 7);
    c.fillStyle = fundo ? `rgba(43,52,64,${0.75 * mau})` : `rgba(17,23,33,${0.85 * mau})`;
    c.fill();
  }
}

// O barco é o serviço: some no meio da tempestade e reaparece quando ela passa.
function pintarBarco(c, L, t, base, onda, mau, semente) {
  const x = L * (0.24 + 0.5 * sorte(semente * 3 + 1) + 0.03 * Math.sin(t * 0.11 + semente));
  const y = base + onda(x);
  const s = L * 0.0125;
  c.save();
  c.globalAlpha = 1 - Math.min(1, mau * 1.8);
  c.translate(x, y + s * mau * 5);
  c.rotate(Math.atan2(onda(x + 8) - onda(x - 8), 16) * 1.4 + Math.sin(t * 0.8 + semente) * 0.03);
  c.fillStyle = '#fffaf0';
  c.beginPath();
  c.moveTo(0.4 * s, -10 * s);
  c.quadraticCurveTo(4.6 * s, -5.5 * s, 5 * s, -1.6 * s);
  c.lineTo(0.4 * s, -1.6 * s);
  c.fill();
  c.fillStyle = ['#e4572e', '#d99a1c', '#2b5d73', '#a63d57'][Math.floor(sorte(semente * 7) * 4)];
  c.beginPath();
  c.moveTo(-0.4 * s, -8.6 * s);
  c.quadraticCurveTo(-3.4 * s, -4.6 * s, -4 * s, -1.6 * s);
  c.lineTo(-0.4 * s, -1.6 * s);
  c.fill();
  c.fillStyle = '#3b2a20';
  c.beginPath();
  c.moveTo(-5 * s, -1 * s);
  c.lineTo(5.8 * s, -1 * s);
  c.quadraticCurveTo(4.4 * s, 1.4 * s, 3 * s, 1.6 * s);
  c.lineTo(-3.4 * s, 1.6 * s);
  c.fill();
  c.restore();
}

function pintarReflexo(c, L, t, x, base, i, forca, semente) {
  c.fillStyle = `rgba(255,240,196,${0.5 * forca})`;
  for (let k = 0; k < 6; k++) {
    const n = k + i * 11 + semente * 3;
    const brilho = 0.5 + 0.5 * Math.sin(t * (0.7 + sorte(n)) + n * 5);
    const largo = L * (0.02 + 0.045 * sorte(n + 0.5)) * (1 + i * 0.35) * brilho;
    const dx = (sorte(n * 1.3) - 0.5) * L * (0.1 + 0.07 * i);
    c.beginPath();
    c.ellipse(x + dx, base + L * (0.02 + 0.075 * sorte(n * 2.1)), largo, L * 0.0028, 0, 0, 7);
    c.fill();
  }
}

// Um raio a cada cinco segundos, mais ou menos: um clarão que apaga devagar, sem piscar.
function pintarRaio(c, L, horizonte, t, forca, semente) {
  const vez = Math.floor(t / 5);
  const passou = t - vez * 5 - 0.6 - 2.6 * sorte(vez + semente * 13);
  if (passou < 0 || passou > 0.9) return;
  const luz = Math.exp(-passou * 4.5) * forca;
  c.fillStyle = `rgba(196,212,235,${0.42 * luz})`;
  c.fillRect(0, 0, L, L);
  let x = L * (0.2 + 0.6 * sorte(vez * 3.7 + semente));
  let y = L * 0.12;
  c.beginPath();
  c.moveTo(x, y);
  for (let k = 0; y < horizonte; k++) {
    x += L * 0.11 * (sorte(vez * 17 + k * 2.3) - 0.5);
    y += L * 0.055;
    c.lineTo(x, Math.min(y, horizonte));
  }
  c.lineJoin = 'round';
  c.strokeStyle = `rgba(190,210,255,${0.35 * luz})`;
  c.lineWidth = L * 0.03;
  c.stroke();
  c.strokeStyle = `rgba(255,255,255,${luz})`;
  c.lineWidth = L * 0.008;
  c.stroke();
}

function pintarChuva(c, L, t, mau, semente) {
  c.beginPath();
  for (let i = 0; i < 70 * mau; i++) {
    const y = ((sorte(i * 1.7 + semente) + t * (1.5 + 0.7 * sorte(i))) % 1.2 - 0.1) * L;
    const x = ((sorte(i * 3.1 + semente) * 1.4 - y / L * 0.25) % 1.4) * L;
    const tam = L * (0.03 + 0.03 * sorte(i * 5));
    c.moveTo(x, y);
    c.lineTo(x - tam * 0.25, y + tam);
  }
  c.strokeStyle = `rgba(205,222,232,${0.3 * mau})`;
  c.lineWidth = L * 0.0035;
  c.stroke();
}

function pintarNevoa(c, L, t, forca) {
  c.fillStyle = `rgba(178,194,194,${0.8 * forca})`;
  c.fillRect(0, 0, L, L);
  for (let i = 0; i < 4; i++) {
    const x = L * (0.5 + 0.35 * Math.sin(t * 0.18 + i * 1.9));
    const y = L * (0.3 + 0.16 * i);
    const banco = c.createRadialGradient(x, y, 0, x, y, L * 0.5);
    banco.addColorStop(0, `rgba(226,234,230,${0.6 * forca})`);
    banco.addColorStop(1, 'rgba(226,234,230,0)');
    c.save();
    c.translate(0, y * 0.72);
    c.scale(1, 0.28);
    c.fillStyle = banco;
    c.fillRect(0, y - L, L, L * 2);
    c.restore();
  }
}
