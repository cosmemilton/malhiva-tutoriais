//! Desenha uma rosácea, a janela redonda das catedrais, a partir de um texto.
//! Nada aqui depende da hora nem da sorte: o mesmo texto sempre gera o mesmo vitral.

use std::f32::consts::{PI, TAU};

const LADO: usize = 1200; // largura e altura da imagem, em pixels
const AMOSTRAS: usize = 3; // nas bordas, cada pixel é a média de 3 x 3 cálculos
const CHUMBO: f32 = 0.0088; // metade da espessura do chumbo que separa as peças
const FIO: f32 = 0.0036; // o mesmo, para os fios finos dentro de cada peça
const FAIXA: f32 = 0.885; // onde começa a faixa enfeitada, perto da moldura
const MOLDURA: f32 = 0.970;

/// O centro da janela é (0, 0) e a moldura termina a 1 de distância.
type Ponto = [f32; 2];
type Cor = [f32; 3];

pub fn desenhar(texto: &str) -> Vec<u8> {
    let janela = Janela::nova(&mut Sorte::de(texto));
    let pixels: Vec<_> = (0..LADO * LADO).map(|i| janela.pixel(i % LADO, i / LADO)).collect();
    let brilho = desfocar(&pixels);
    let bytes: Vec<u8> = pixels.iter().zip(brilho).flat_map(|(p, b)| revelar(*p, b)).collect();
    em_png(&bytes)
}

// ---------------------------------------------------------------- a janela

#[derive(Clone, Copy)]
enum Forma {
    Circulo { centro: Ponto, raio: f32 },
    /// Começa estreita perto do centro e termina redonda, apontando para fora.
    Petala { eixo: Ponto, inicio: f32, fim: f32, pe: f32, cabeca: f32 },
}

struct Peca {
    forma: Forma,
    fora: Cor,
    dentro: Cor,
    partes: f32,
}

/// Um vidro: a cor, um número só dele e a distância até o chumbo (negativa em cima do chumbo).
type Vidro = (Cor, u32, f32);

struct Janela {
    petalas: u32,
    /// Metade do ângulo de uma fatia. A janela inteira é esta meia fatia, espelhada em volta do centro.
    fatia: f32,
    pecas: Vec<Peca>,
    cacos: Vec<(Ponto, u32)>,
    estrela: [f32; 2],
    fundo: [Cor; 2],
    borda: [Cor; 3],
    enfeites: f32,
    contas: bool,
    sol: Ponto,
    ceu: Ponto,
}

impl Janela {
    fn nova(sorte: &mut Sorte) -> Self {
        let petalas = sorte.escolhe(&[6, 8, 8, 10, 10, 12, 12, 14, 16]);
        let fatia = PI / petalas as f32;
        let cores = paleta(sorte);
        let mut janela = Janela {
            petalas,
            fatia,
            pecas: Vec::new(),
            cacos: Vec::new(),
            estrela: [sorte.entre(0.55, 0.86), sorte.entre(0.38, 0.62)],
            fundo: [cores[0], cores[1]],
            borda: [cores[0], cores[3], cores[5]],
            enfeites: (petalas * if petalas < 10 { 5 } else { 3 }) as f32,
            contas: sorte.proximo() < 0.65,
            sol: [sorte.entre(-0.30, 0.30), sorte.entre(-0.38, 0.05)],
            ceu: [sorte.entre(0.0, 90.0), sorte.entre(0.0, 90.0)],
        };

        let miolo = sorte.entre(0.13, 0.20);
        janela.pecas.push(Peca {
            forma: Forma::Circulo { centro: [0.0, 0.0], raio: miolo },
            fora: cores[3],
            dentro: cores[5],
            partes: petalas as f32,
        });

        // As pétalas saem do miolo. Quanto mais curtas, maiores os círculos que cabem depois delas.
        let largura = fatia.sin() * sorte.entre(0.86, 0.95);
        let inicio = miolo + sorte.entre(0.03, 0.06);
        let fim = sorte.entre(0.34, 0.64);
        janela.petala(0.0, inicio, fim, largura, [cores[2], cores[3]], sorte);
        // Às vezes há uma segunda volta de pétalas, encaixada entre as primeiras.
        if fim < 0.46 && sorte.proximo() < 0.6 {
            janela.petala(fatia, fim * 0.98, sorte.entre(0.66, 0.72), largura * 0.98, [cores[4], cores[1]], sorte);
        }

        // Os vãos recebem o maior círculo que couber, ora entre as pétalas, ora na direção delas.
        for volta in 0..7 {
            let (centro, raio) = janela.maior_vao();
            if raio < 0.016 {
                break;
            }
            let (fora, dentro) = match volta {
                0 => (cores[4], cores[2]),
                1 => (cores[3], cores[5]),
                2 => (cores[2], cores[5]),
                _ => (cores[5], cores[5]),
            };
            let partes = if raio > 0.15 { 12.0 } else if raio > 0.08 { 8.0 } else { 6.0 };
            janela.pecas.push(Peca { forma: Forma::Circulo { centro, raio }, fora, dentro, partes });
        }
        janela.quebrar_o_fundo(sorte);
        janela
    }

    fn petala(&mut self, eixo: f32, inicio: f32, fim: f32, largura: f32, [fora, dentro]: [Cor; 2], sorte: &mut Sorte) {
        let forma = Forma::Petala { eixo: [eixo.cos(), eixo.sin()], inicio, fim, pe: inicio * largura * 0.5, cabeca: fim * largura - 0.004 };
        self.pecas.push(Peca { forma, fora, dentro, partes: sorte.escolhe(&[4.0, 5.0, 6.0]) });
    }

    /// Procura, nos dois eixos da fatia, o ponto mais longe de tudo o que já foi desenhado.
    fn maior_vao(&self) -> (Ponto, f32) {
        let mut melhor = ([0.0, 0.0], 0.0);
        for eixo in [self.fatia, 0.0] {
            for passo in 20..89 {
                let r = passo as f32 * 0.01;
                let p = [r * eixo.cos(), r * eixo.sin()];
                let vizinho = r * self.fatia.sin(); // a cópia dele na fatia ao lado
                let folga = self.pecas.iter().map(|peca| peca.forma.contorno(p)).fold(vizinho.min(FAIXA - r), f32::min) - 0.010;
                if folga > melhor.1 {
                    melhor = (p, folga);
                }
            }
        }
        melhor
    }

    /// Espalha pontos pelo fundo. Cada caco de vidro é a região mais perto de um deles.
    fn quebrar_o_fundo(&mut self, sorte: &mut Sorte) {
        let mut pontos: Vec<Ponto> = Vec::new();
        while pontos.len() < 12 {
            let candidatos: [Ponto; 12] = std::array::from_fn(|_| {
                let (r, a) = (sorte.entre(0.15, 0.92), sorte.entre(0.14, 0.86) * self.fatia);
                [r * a.cos(), r * a.sin()]
            });
            // Entre 12 sorteados, fica o mais afastado dos outros: os cacos saem com tamanho parecido.
            let longe = |p: &Ponto| pontos.iter().map(|q| quadrado(*p, *q)).fold(9.0, f32::min);
            pontos.push(candidatos.into_iter().max_by(|a, b| longe(a).total_cmp(&longe(b))).unwrap());
        }
        let (c, s) = ((2.0 * self.fatia).cos(), (2.0 * self.fatia).sin());
        for (i, [x, y]) in pontos.into_iter().enumerate() {
            let i = i as u32 * 3;
            self.cacos.extend([([x, y], i), ([x, -y], i + 1), ([x * c + y * s, x * s - y * c], i + 2)]);
        }
    }

    fn vidro(&self, p: Ponto) -> Vidro {
        let r = tamanho(p);
        let angulo = p[1].atan2(p[0]) + PI;
        if r > FAIXA {
            return self.faixa(r, angulo);
        }
        // Dobra a janela inteira em cima de uma única meia fatia.
        let volta = angulo / (2.0 * self.fatia);
        let numero = volta.round();
        let (s, c) = ((volta - numero) * 2.0 * self.fatia).abs().sin_cos();
        let q = [r * c, r * s];
        let mut chumbo = FAIXA - r;
        for (i, peca) in self.pecas.iter().enumerate() {
            let d = peca.forma.contorno(q);
            chumbo = chumbo.min(d.abs());
            if d < 0.0 {
                let copia = if peca.forma.na_divisa() { volta.floor() } else { numero } as u32 % self.petalas;
                let (cor, parte, fio) = peca.pintar(q, d);
                return (cor, mistura(i as u32 * 97 + parte, copia), (chumbo - CHUMBO).min(fio - FIO));
            }
        }
        // O fundo tem duas cores, separadas por uma estrela que passa por baixo de tudo.
        let [ponta, reentrancia] = self.estrela;
        let b = [reentrancia * self.fatia.cos(), reentrancia * self.fatia.sin()];
        let lado = ((q[0] - ponta) * b[1] - q[1] * (b[0] - ponta)) / tamanho([b[0] - ponta, b[1]]);
        let (caco, fio) = self.caco(q);
        let fio = fio.min(lado.abs() + FIO - CHUMBO * 0.8);
        let cor = self.fundo[(lado < 0.0) as usize];
        (cor, mistura(caco + 1000, (volta * 2.0) as u32), (chumbo - CHUMBO).min(fio - FIO))
    }

    fn caco(&self, q: Ponto) -> (u32, f32) {
        let (mut perto, mut segundo) = ((9.0, 0), (9.0, 0));
        for (i, (centro, _)) in self.cacos.iter().enumerate() {
            let d = quadrado(q, *centro);
            if d < perto.0 {
                segundo = perto;
                perto = (d, i);
            } else if d < segundo.0 {
                segundo = (d, i);
            }
        }
        let entre = quadrado(self.cacos[perto.1].0, self.cacos[segundo.1].0).sqrt().max(1e-4);
        (self.cacos[perto.1].1, (segundo.0 - perto.0) / (2.0 * entre))
    }

    /// A faixa enfeitada que acompanha a moldura.
    fn faixa(&self, r: f32, angulo: f32) -> Vidro {
        let raio = (MOLDURA - FAIXA) / 2.0;
        let volta = angulo / TAU * self.enfeites;
        let numero = volta.floor();
        let passo = TAU / self.enfeites * r;
        let (ao_lado, altura) = ((volta - numero - 0.5) * passo, r - FAIXA - raio);
        let chumbo = (MOLDURA - r).min(r - FAIXA) - CHUMBO;
        let enfeite = if self.contas {
            tamanho([ao_lado, altura]) - raio * 0.56
        } else {
            (ao_lado.abs() * 0.62 + altura.abs()) * 0.85 - raio * 0.62
        };
        let chumbo = chumbo.min(enfeite.abs() - FIO * 1.3);
        if enfeite < 0.0 {
            return (self.borda[2], mistura(7000, numero as u32), chumbo);
        }
        let divisa = passo * 0.5 - ao_lado.abs() - FIO * 1.3;
        (self.borda[numero as usize % 2], mistura(8000, numero as u32), chumbo.min(divisa))
    }

    // ------------------------------------------------------------ a luz

    fn pixel(&self, x: usize, y: usize) -> [f32; 4] {
        let em = |pixel: usize, k: f32| ((pixel as f32 + k) / LADO as f32 * 2.0 - 1.0) * 1.003;
        let centro = [em(x, 0.5), em(y, 0.5)];
        let r = tamanho(centro);
        if r > 1.01 {
            return [0.0; 4];
        }
        // Longe das bordas, um cálculo por pixel basta. Em cima delas, a média de vários alisa o contorno.
        let ([r1, g1, b1], borda) = self.luz(centro);
        if borda.abs() > 3.0 / LADO as f32 && r < 0.99 {
            return [r1, g1, b1, 1.0];
        }
        let mut soma = [0.0; 4];
        for i in 0..AMOSTRAS * AMOSTRAS {
            let k = |i: usize| (i as f32 + 0.5) / AMOSTRAS as f32;
            let p = [em(x, k(i % AMOSTRAS)), em(y, k(i / AMOSTRAS))];
            if tamanho(p) < 1.0 {
                let (cor, _) = self.luz(p);
                (0..3).for_each(|c| soma[c] += cor[c]);
                soma[3] += 1.0;
            }
        }
        soma.map(|v| v / (AMOSTRAS * AMOSTRAS) as f32)
    }

    /// A cor da luz que chega deste ponto e a distância dele até a borda do chumbo.
    fn luz(&self, p: Ponto) -> (Cor, f32) {
        let r = tamanho(p);
        let ferro = r - MOLDURA + CHUMBO;
        if ferro > 0.0 {
            return (metal(ferro / (1.0 - MOLDURA + CHUMBO), p, r), ferro);
        }
        let (cor, numero, d) = self.vidro(p);
        if d < 0.0 {
            // No chumbo, compara com o ponto ao lado para saber de que lado a luz bate.
            let claro = ((self.vidro([p[0] - 0.0016, p[1] - 0.0016]).2 - d) * 460.0).clamp(-0.6, 1.0);
            return ([0.008 + 0.012 * claro, 0.009 + 0.013 * claro, 0.013 + 0.018 * claro], d);
        }
        // Atrás da janela há um sol e um céu com nuvens.
        let sol = 0.34 + 2.5 * (-2.3 * quadrado(p, self.sol)).exp();
        let nuvens = 0.55 + 0.9 * nevoa([p[0] * 1.9 + self.ceu[0], p[1] * 1.9 + self.ceu[1]], 4);
        // O vidro é feito à mão: cada peça tem uma espessura, com riscos e ondas. Quanto mais grosso, mais escura a cor.
        let (s, c) = (acaso(numero, 2) * PI).sin_cos();
        let riscos = nevoa([(p[0] * c - p[1] * s) * 7.0 + acaso(numero, 3) * 60.0, (p[0] * s + p[1] * c) * 38.0], 3);
        let ondas = nevoa([p[0] * 26.0, p[1] * 26.0], 2);
        let espessura = 0.36 + 0.66 * acaso(numero, 1) + 0.62 * riscos + 0.26 * ondas;
        let forca = sol * nuvens * (1.62 - 0.62 * espessura) * (0.40 + 0.60 * suave(d / 0.028));
        (cor.map(|v| (v.powf(espessura) + 0.006) * forca), d)
    }
}

impl Forma {
    /// Se a peça fica na divisa de duas fatias, metade dela em cada uma.
    fn na_divisa(&self) -> bool {
        match *self {
            Forma::Circulo { centro, .. } => centro[1] > 0.0,
            Forma::Petala { eixo, .. } => eixo[1] > 0.0,
        }
    }

    /// Distância até o contorno: negativa do lado de dentro.
    fn contorno(&self, p: Ponto) -> f32 {
        match *self {
            Forma::Circulo { centro, raio } => quadrado(p, centro).sqrt() - raio,
            Forma::Petala { eixo, inicio, fim, pe, cabeca } => {
                let ([ao_longo, lado], altura) = (deitar(p, eixo, inicio), fim - inicio);
                let b = (pe - cabeca) / altura;
                let a = (1.0 - b * b).sqrt();
                let k = ao_longo * a - lado * b;
                if k < 0.0 {
                    tamanho([ao_longo, lado]) - pe
                } else if k > a * altura {
                    tamanho([ao_longo - altura, lado]) - cabeca
                } else {
                    lado * a + ao_longo * b - pe
                }
            }
        }
    }
}

impl Peca {
    /// Divide a peça em vidros menores.
    fn pintar(&self, p: Ponto, d: f32) -> Vidro {
        match self.forma {
            Forma::Circulo { raio, .. } if raio < 0.032 => (self.dentro, 0, 9.0),
            Forma::Circulo { centro, raio } => {
                let (dx, dy) = (p[0] - centro[0], p[1] - centro[1]);
                let (r, grande) = (tamanho([dx, dy]), raio > 0.085);
                let miolo = raio * if grande { 0.60 } else { 0.48 };
                let volta = (dy.atan2(dx) - centro[1].atan2(centro[0])) / TAU + 2.0;
                if r < miolo {
                    if !grande {
                        return (self.dentro, 0, miolo - r);
                    }
                    // Os círculos grandes têm uma flor no meio.
                    let lobos = (self.partes / 2.0).min(8.0);
                    let flor = (r - miolo * (0.63 + 0.24 * (volta * lobos * TAU).cos())) * 0.72;
                    let semente = r - miolo * 0.24;
                    if semente < 0.0 {
                        return (self.fora, 1, -semente);
                    }
                    let cor = if flor < 0.0 { self.dentro } else { grosso(self.fora) };
                    return (cor, 2 + (flor < 0.0) as u32, flor.abs().min(miolo - r).min(semente));
                }
                let volta = volta * self.partes;
                let numero = volta.round() as u32 % self.partes as u32;
                let fio = ((0.5 - (volta - volta.round()).abs()) * TAU / self.partes * r).min(r - miolo);
                (if numero % 2 == 0 { self.fora } else { grosso(self.fora) }, 10 + numero, fio)
            }
            Forma::Petala { eixo, inicio, fim, cabeca, .. } => {
                let [ao_longo, lado] = deitar(p, eixo, inicio);
                let casca = cabeca * 0.30;
                let passo = (fim + cabeca - inicio) / self.partes;
                let seta = (ao_longo + lado * 0.8) / passo;
                let corte = |n: f32| (n - n.round()).abs() * 0.78;
                if -d > casca {
                    // O interior é dividido em setas que apontam para fora.
                    return (self.dentro, 40 + (seta / 1.6).round() as i32 as u32, (-d - casca).min(corte(seta / 1.6 + 0.5) * passo * 1.6));
                }
                (self.fora, 60 + seta.floor() as i32 as u32, (casca + d).min(corte(seta) * passo))
            }
        }
    }
}

// ---------------------------------------------------------------- as cores

/// Seis cores que combinam: os dois fundos, a pétala, o interior dela, os círculos e os detalhes.
fn paleta(sorte: &mut Sorte) -> [Cor; 6] {
    // Cada cor é luminosidade, força e tom.
    const NOITE: [f32; 3] = [0.40, 0.20, 268.0];
    const AZUL: [f32; 3] = [0.52, 0.23, 262.0];
    const CEU: [f32; 3] = [0.72, 0.15, 236.0];
    const MAR: [f32; 3] = [0.74, 0.14, 196.0];
    const MATA: [f32; 3] = [0.48, 0.13, 160.0];
    const VERDE: [f32; 3] = [0.68, 0.18, 148.0];
    const OURO: [f32; 3] = [0.86, 0.17, 88.0];
    const AMBAR: [f32; 3] = [0.76, 0.18, 62.0];
    const FOGO: [f32; 3] = [0.66, 0.21, 38.0];
    const RUBI: [f32; 3] = [0.56, 0.23, 24.0];
    const VINHO: [f32; 3] = [0.43, 0.18, 14.0];
    const ROSA: [f32; 3] = [0.68, 0.22, 2.0];
    const VIOLETA: [f32; 3] = [0.50, 0.24, 298.0];
    const LILAS: [f32; 3] = [0.72, 0.17, 308.0];
    let tema = sorte.escolhe(&[
        [NOITE, AZUL, OURO, RUBI, CEU, OURO],
        [AZUL, NOITE, CEU, VIOLETA, AMBAR, OURO],
        [NOITE, VIOLETA, ROSA, AZUL, MAR, OURO],
        [RUBI, VINHO, OURO, AZUL, CEU, OURO],
        [MATA, NOITE, OURO, VERDE, FOGO, OURO],
        [MATA, VERDE, MAR, AZUL, AMBAR, ROSA],
        [VINHO, RUBI, AMBAR, VIOLETA, CEU, OURO],
        [VIOLETA, NOITE, LILAS, ROSA, MAR, AMBAR],
        [AZUL, MATA, OURO, FOGO, VERDE, OURO],
        [VINHO, VIOLETA, ROSA, FOGO, LILAS, CEU],
        [NOITE, MATA, MAR, OURO, RUBI, CEU],
        [NOITE, AZUL, CEU, MAR, ROSA, OURO],
    ]);
    let giro = sorte.entre(-14.0, 14.0);
    tema.map(|[luz, forca, tom]| cor_de(luz, forca, tom + giro + sorte.entre(-7.0, 7.0)))
}

/// De luminosidade, força e tom (OKLCH) para vermelho, verde e azul lineares.
fn cor_de(luz: f32, forca: f32, tom: f32) -> Cor {
    let (s, c) = tom.to_radians().sin_cos();
    let (a, b) = (forca * c, forca * s);
    let l = (luz + 0.396_337_78 * a + 0.215_803_76 * b).powi(3);
    let m = (luz - 0.105_561_346 * a - 0.063_854_17 * b).powi(3);
    let s = (luz - 0.089_484_18 * a - 1.291_485_5 * b).powi(3);
    [
        4.076_741_7 * l - 3.307_711_6 * m + 0.230_969_94 * s,
        -1.268_438 * l + 2.609_757_4 * m - 0.341_319_4 * s,
        -0.004_196_086_3 * l - 0.703_418_6 * m + 1.707_614_7 * s,
    ]
    .map(|v| v.clamp(0.004, 0.86))
}

/// O mesmo vidro, mais grosso: a cor fica mais funda.
fn grosso(cor: Cor) -> Cor {
    cor.map(|v| v.powf(1.7))
}

/// A moldura de ferro: um arco arredondado, claro do lado de onde vem a luz.
fn metal(altura: f32, p: Ponto, r: f32) -> Cor {
    let inclinacao = (altura * 2.0 - 1.0) * (p[0] + p[1]) / (r * 1.42);
    let claro = 0.008 + 0.075 * (-inclinacao).max(0.0).powi(2) + 0.010 * nevoa([p[0] * 60.0, p[1] * 60.0], 2);
    [claro * 0.90, claro * 0.94, claro * 1.10]
}

/// Soma o brilho, comprime as luzes fortes e leva para os 8 bits da imagem.
fn revelar(p: [f32; 4], brilho: Cor) -> [u8; 4] {
    let canal = |i: usize| {
        let v = p[i] / p[3].max(1e-4) + brilho[i] * 0.42;
        let v = 1.0 - (-v * 1.35).exp();
        ((if v < 0.003_130_8 { v * 12.92 } else { 1.055 * v.powf(1.0 / 2.4) - 0.055 }) * 255.0 + 0.5) as u8
    };
    [canal(0), canal(1), canal(2), (p[3] * 255.0 + 0.5) as u8]
}

/// A luz que vaza dos vidros mais claros: uma cópia bem desfocada, só com o que passa de um limite.
fn desfocar(pixels: &[[f32; 4]]) -> Vec<Cor> {
    const RAIO: usize = 9;
    let mut de: Vec<Cor> = pixels.iter().map(|p| std::array::from_fn(|c| (p[c] - 0.30).max(0.0))).collect();
    for _ in 0..3 {
        for passo in [1, LADO] {
            let mut para = vec![[0.0; 3]; de.len()];
            for linha in 0..LADO {
                let inicio = if passo == 1 { linha * LADO } else { linha };
                let em = |i: usize| if i < LADO { de[inicio + i * passo] } else { [0.0; 3] };
                let mut soma = [0.0; 3];
                (0..RAIO).for_each(|i| (0..3).for_each(|c| soma[c] += em(i)[c]));
                for i in 0..LADO {
                    let (entra, sai) = (em(i + RAIO), if i > RAIO { em(i - RAIO - 1) } else { [0.0; 3] });
                    (0..3).for_each(|c| soma[c] += entra[c] - sai[c]);
                    para[inicio + i * passo] = soma.map(|v| v.max(0.0) / (2 * RAIO + 1) as f32);
                }
            }
            de = para;
        }
    }
    de
}

fn em_png(bytes: &[u8]) -> Vec<u8> {
    let mut arquivo = Vec::new();
    let mut png = png::Encoder::new(&mut arquivo, LADO as u32, LADO as u32);
    png.set_color(png::ColorType::Rgba);
    png.set_depth(png::BitDepth::Eight);
    png.set_compression(png::Compression::Fast);
    let mut escrita = png.write_header().expect("cabeçalho do PNG");
    escrita.write_image_data(bytes).expect("imagem do PNG");
    escrita.finish().expect("fim do PNG");
    arquivo
}

// ---------------------------------------------------------------- contas de apoio

fn tamanho([x, y]: Ponto) -> f32 {
    (x * x + y * y).sqrt()
}

fn quadrado(a: Ponto, b: Ponto) -> f32 {
    let (x, y) = (a[0] - b[0], a[1] - b[1]);
    x * x + y * y
}

/// Gira o ponto para o eixo da pétala: quanto andou ao longo dela e quanto se afastou para o lado.
fn deitar([x, y]: Ponto, [c, s]: Ponto, inicio: f32) -> Ponto {
    [x * c + y * s - inicio, (y * c - x * s).abs()]
}

fn suave(t: f32) -> f32 {
    let t = t.clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

fn mistura(a: u32, b: u32) -> u32 {
    let h = (a.wrapping_mul(0x9e37_79b1) ^ b.wrapping_add(0x85eb_ca77)).wrapping_mul(0xc2b2_ae3d);
    (h ^ (h >> 15)).wrapping_mul(0x27d4_eb2f) ^ (h >> 13)
}

/// Um número entre 0 e 1 que parece ao acaso, mas é sempre o mesmo para as mesmas entradas.
fn acaso(a: u32, b: u32) -> f32 {
    (mistura(a, b) >> 8) as f32 / (1 << 24) as f32
}

/// Ruído em camadas, como névoa: entre 0 e 1, com média perto de 0,5.
fn nevoa(p: Ponto, camadas: u32) -> f32 {
    let (mut soma, mut peso, mut escala) = (0.0, 0.5, 1.0);
    for camada in 0..camadas {
        // Somar 400 deixa tudo positivo: cortar a parte decimal já dá o canto da célula.
        let (x, y) = (p[0] * escala + 400.0, p[1] * escala + 400.0);
        let (i, j) = (x as u32, y as u32);
        let (u, v) = (suave(x - i as f32), suave(y - j as f32));
        let canto = |a: u32, b: u32| acaso(i + a, j + b + camada * 9973);
        let cima = canto(0, 0) + (canto(1, 0) - canto(0, 0)) * u;
        let baixo = canto(0, 1) + (canto(1, 1) - canto(0, 1)) * u;
        soma += peso * (cima + (baixo - cima) * v);
        peso *= 0.5;
        escala *= 2.0;
    }
    soma / (1.0 - 0.5f32.powi(camadas as i32))
}

/// Sorteios que começam sempre do mesmo lugar para o mesmo texto.
struct Sorte(u64);

impl Sorte {
    fn de(texto: &str) -> Self {
        Sorte(texto.bytes().fold(0xcbf2_9ce4_8422_2325, |h, b| (h ^ b as u64).wrapping_mul(0x0100_0000_01b3)))
    }

    fn proximo(&mut self) -> f32 {
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let z = (self.0 ^ (self.0 >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        let z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        ((z ^ (z >> 31)) >> 40) as f32 / (1 << 24) as f32
    }

    fn entre(&mut self, a: f32, b: f32) -> f32 {
        a + (b - a) * self.proximo()
    }

    fn escolhe<T: Copy>(&mut self, itens: &[T]) -> T {
        itens[(self.proximo() * itens.len() as f32) as usize]
    }
}
