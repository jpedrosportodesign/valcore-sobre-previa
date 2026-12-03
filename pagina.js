// =====================================================================================================================
// Página A Valcore · a experiência 3D (versão 3)
//
// Ordem de leitura:
//   1 ajustes · 2 ruído, tela cheia e energia do cursor · 3 camadas de projeto e de real · 4 fundo, terreno e poeira ·
//   5 cena do prédio · 6 cena do símbolo · 7 títulos em tinta dourada · 8 imagem final (cenas, passagem, brilho,
//   saída e qualidade) · 9 cursor (energia e arrastar) · 10 rolagem, seções e guias · 11 quadro a quadro · 12 início
//
// O que mudou da versão 2 (retorno do João de 2 de dezembro de 2026):
//   - títulos dourados: volta a entrada da versão 1 (a frente em brasa que brilha de verdade, pelo brilho da cena),
//     agora com a letra nítida na resolução da tela e a névoa com desfoque de verdade (sem as letras fantasmas);
//   - propósito no computador: a frase volta a subir com a página, como na versão 1, abaixo do prédio, e a frente do
//     prédio vira real junto com a frase (nada mais esconde a construção). No celular continua como estava;
//   - energia do cursor: só perto da fachada (não escorre mais pela rua e pelas linhas que vão para o fundo); nas
//     laterais do símbolo ela continua a da frente, como se a lateral fosse a frente dobrada na quina, com a malha
//     desenhada no plano de cada lateral;
//   - símbolo parado no centro (sem deslizar de um lado para o outro); os pilares se alternam em volta dele e o
//     quadro final fica centralizado.
//
// O que mudou da versão 1 para a 2 (diagnóstico completo em ../DIAGNOSTICO.md):
//   - cursor: a energia virou um rastro que se espalha devagar e some sozinho (o mesmo princípio da pedra do Igloo).
//     Ele acende uma malha de cálculo estrutural e pole o latão por onde passa; não há mais anéis correndo;
//   - imagem: brilho (bloom) em cadeia de resoluções com média de Karis (sem quadradinhos), antisserrilhado no reflexo
//     do latão, resolução do 3D pela quantidade de pixels com ajuste automático, grão e vinheta na saída;
//   - títulos dourados: desenhados por último, na resolução do aparelho, fora do brilho e da conversão de cor;
//   - passagem entre cenas: a mesma da home (o desenho do prédio acende em dourado à frente de um fio de luz);
//   - câmera em curva contínua e amortecida, mais longe do prédio;
//   - carga: o modelo chega pronto (arestas e pontos já calculados) e os shaders compilam em paralelo.
// =====================================================================================================================
import * as THREE from 'three';

// ---------------------------------------------------------------------------------------------------------------------
// 1. Ajustes (tudo o que se calibra fica aqui)
// ---------------------------------------------------------------------------------------------------------------------
const CELULAR = matchMedia('(max-width: 760px)').matches;
const REDUZ = matchMedia('(prefers-reduced-motion: reduce)').matches;
const AJUSTE = {
  fundo: '#0A151A',                          // azul-escuro da Valcore, mais fundo que o #18242A da home
  ouro: new THREE.Color('#F4C27C'),          // frente de luz (revelação, energia do cursor, títulos)
  traco: new THREE.Color('#A9C1CC'),         // traço de projeto (frio)
  creme: new THREE.Color('#EDE6D6'),
  latao: new THREE.Color('#B4925F'),         // o símbolo real: latão de placa arquitetônica, mais sóbrio (menos laranja)
  // resolução: a tela (títulos e saída) na resolução do aparelho; o 3D por quantidade de pixels, com ajuste automático
  // escalaMin = o mínimo a que a resolução do 3D pode cair se o aparelho não der conta (antes 0,6: ficava serrilhado);
  // aa = antisserrilhado extra na saída (FXAA), ligado no celular e onde não há amostras múltiplas
  qualidade: { dprTela: CELULAR ? 3 : 2, pixels3D: CELULAR ? 1.1e6 : 3.6e6, escalaMin: CELULAR ? 0.82 : 0.78, msaa: 4, aa: CELULAR },
  brilho: { forca: 0.3, limiar: 1.0, joelho: 0.6, niveis: CELULAR ? 5 : 6 },
  saida: { exposicao: 1.0, vinheta: 0.3, grao: 0.026 },
  // energia do cursor: raio do traço (fração da altura do mapa), brilho da borda que avança, malha e polimento.
  // fachada: a energia vale até 1,2 m da fachada e some até 3 m (a rua e o fundo das lojas não acendem).
  // desdobra: quanto a lateral do símbolo "continua" a frente (1 = a lateral é a frente dobrada na quina)
  energia: { raioPredio: 0.07, raioSimbolo: 0.055, aro: 0.6, malhaAro: 2.6, malhaDentro: 0.55, polimento: 0.8,
    fachada: [0.6, 1.2, 3.0], desdobra: 0.75 },
  // títulos em tinta dourada (os números da versão 1, que o João aprovou): a brasa na frente (vezes o dourado, acima
  // de 1 brilha de verdade), a névoa dourada em volta, o desfoque da névoa (fração do corpo da letra) e o quanto da
  // brasa vai para o brilho da cena
  titulos: { brasa: 5.0, nevoa: 0.45, desfoque: 0.14, brilho: 2.4 },
  // o nome VALCORE grande da abertura (versões C e D): aro = largura da brasa (maior = faixa mais larga); nevoa = força da
  // névoa dourada; desfoque = tamanho da névoa (fração da altura das letras); projeto = força do contorno e das linhas
  // de construção; sobe = quanto o nome sobe ao entrar (fração da altura da tela)
  // C (aparece): o projeto se desenha em desenho[0..1] s; a brasa acende o começo do nome até "acende" e depois anda com
  // a rolagem entre rolagem[0..1] (fração da altura da tela). D (some): a brasa revela em revela[0..1] s e outra frente
  // consome o nome entre consome[0..1] da rolagem; paralaxe = o quanto o nome fica para trás da página (só no computador)
  // brasa e brilho = força da brasa no nome e quanto dela vai para o brilho da cena (menores que nos títulos: as letras são enormes)
  logo: { aro: 0.00022, brasa: 3.4, brilho: 1.5, nevoa: 0.45, desfoque: 0.09, projeto: 1.0, sobe: 0.035,
    aparece: { desenho: [0.15, 2.9], acende: 0.33, rolagem: [0.02, 0.45] },
    some: { desenho: [0.05, 1.15], revela: [0.85, 3.25], consome: [0.02, 0.24], paralaxe: 0.85 },
    // C (pronto): o nome já entra inteiro (sobe por trás da máscara, como os textos) e a brasa só o consome na rolagem
    pronto: { consome: [0.02, 0.32] } },
  // E: o nome como objeto da cena. distancia = quantas vezes a distância da câmera ao prédio (maior = mais longe, atrás
  // dele); espessura e chanfro em unidades do desenho do logo (as letras têm 54 de altura); nevoa = o quanto a base das
  // letras some na névoa; brasa = força da brasa nas frentes
  // inclina = o quanto o nome se vira para a câmera (0 = de pé no mundo, mostra a parte de baixo das letras; 1 = de frente)
  logo3d: { distancia: 1.55, espessura: 3.6, chanfro: 0.9, inclina: 0.65, nevoa: 0.5, brasa: 3.4 },
  // enquadramento do prédio na abertura de cada versão (fração da tela: x positivo = prédio para a direita, y positivo =
  // prédio para baixo), tirado do quanto o João arrastou a imagem nos frames do Figma; volta ao centro ao rolar
  // versões E, F e G: cor do nome em cima, cor embaixo (degradê) e o quanto a luz do cursor clareia (cores da marca)
  corLogo: { creme: ['#E6DFCF', '#7D776C', 0.45], camurca: ['#A27B57', '#3B2B1E', 0.6], azul: ['#3A6A70', '#18242A', 0.7] },
  herois: { a: [0.174, 0], b: [-0.056, -0.133], c: [0, 0.02], d: [0, 0.075], e: [0, 0.075], f: [0, 0.075], g: [0, 0.075] },
  heroisCel: { a: [0, 0], b: [0, -0.02], c: [0, 0.075], d: [0, -0.05], e: [0, -0.05], f: [0, -0.05], g: [0, -0.05] },
  // propósito no computador: a frase revela entre estas alturas da tela (topo do título), subindo com a página
  // subida = quanto a imagem do prédio sobe para dar lugar à frase (fração da altura da tela)
  proposito: { inicio: 0.94, fim: 0.5, subida: 0.13 },
  // lote: onde o chão real começa e termina de se dissolver no fundo (distância ao centro do lote, em metros)
  predio: { lote: [30, 54], escala: 9, freq: 0.11, ruido: 3.6, centro: [-23, 0, -5], inicio: 11, fim: 54, brilho: 1.3, ganho: 0.45, vitrine: 0.85 },
  // entrada = duração da entrada da cena (s); reflexo = o quanto o logo inclina no fim da seção para acender o brilho
  simbolo: { escala: 1, freq: 2.2, ruido: 0.55, entrada: 3.4, reflexo: 0.1, faixaLuz: 1.9 },
  // passagem entre cenas: os números da transição aprovada da home (capacidade → obras). luz = brilho do papel e da
  // luz à frente (1 = o creme da home); quente = força da faixa de papel atrás da borda; faixa = largura dela (fração da
  // tela); inicio/fim = trecho da passagem em que a frente atravessa a tela
  // arrasto = quanto o 3D é empurrado pela passagem (fração da altura da tela; o Igloo usa 0,4); deslocamento e cor =
  // a refração perto da borda
  passagem: { suave: 1.0, amp: 0.2, escala: 1.4, direcao: 0.9, luz: 1.0, quente: 1.0, faixa: 0.028, inicio: 0.0, fim: 0.66,
    arrasto: 0.34, deslocamento: 0.045, cor: 0.0055, borda: 0.13 },
  // como conduzimos (rolagem horizontal): frente = onde fica a frente de revelação (fração da largura da tela);
  // inercia = quão rápido a frente alcança a rolagem (por segundo); camera = quanto a câmera do símbolo anda de lado
  // (unidades da cena: o logo e a poeira andam mais devagar que o texto, os morros quase nada); numeros = quanto os
  // números grandes ficam para trás do texto (0 = andam junto)
  // maciez = quão rápido a faixa alcança a rolagem (menor = mais macio)
  // virada = em que ponto da faixa a virada da câmera está mais rápida (fração da largura da tela); giro = o quanto
  // ela vira (radianos, pouco); passo = quanto ela anda de lado nessa virada; camera = o andar lento que continua
  conducao: { frente: CELULAR ? 0.9 : 0.58, inercia: 5, camera: CELULAR ? 8 : 14, numeros: 0.12, maciez: 7,
    virada: 0.3, giro: 0.2, passo: CELULAR ? 2.4 : 4.6 },
  rolagem: 9,                                // amortecimento da roda do mouse (por segundo): maior = mais rápido
  camera: 3.4,                               // amortecimento da câmera (por segundo)
};

// ---------------------------------------------------------------------------------------------------------------------
// 2. Ruído, tela cheia e a energia do cursor
//    Ruído: uma textura 3D pequena (32³, duas oitavas que se repetem sem emenda) lida no lugar das contas de ruído que
//    a versão 1 fazia em cada pixel. É o maior ganho de desempenho no celular.
// ---------------------------------------------------------------------------------------------------------------------
function criaRuido3D(N = 32) {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let s = 1234567;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const G = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const mix = (a, b, t) => a + (b - a) * t;
  function perlin(x, y, z, per) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const fx = x - X, fy = y - Y, fz = z - Z;
    const g = (i, j, k, dx, dy, dz) => {
      const h = (perm[perm[perm[(X + i) % per] + ((Y + j) % per)] + ((Z + k) % per)] % 12) * 3;
      return G[h] * dx + G[h + 1] * dy + G[h + 2] * dz;
    };
    const u = fade(fx), v = fade(fy), w = fade(fz);
    return mix(
      mix(mix(g(0, 0, 0, fx, fy, fz), g(1, 0, 0, fx - 1, fy, fz), u), mix(g(0, 1, 0, fx, fy - 1, fz), g(1, 1, 0, fx - 1, fy - 1, fz), u), v),
      mix(mix(g(0, 0, 1, fx, fy, fz - 1), g(1, 0, 1, fx - 1, fy, fz - 1), u), mix(g(0, 1, 1, fx, fy - 1, fz - 1), g(1, 1, 1, fx - 1, fy - 1, fz - 1), u), v), w);
  }
  const d = new Uint8Array(N * N * N * 2);
  const b = (v) => Math.max(0, Math.min(255, Math.round((v * 0.75 + 0.5) * 255)));
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i += 2) {
    d[i] = b(perlin(x / N * 4, y / N * 4, z / N * 4, 4));
    d[i + 1] = b(perlin(x / N * 8, y / N * 8, z / N * 8, 8));
  }
  const t = new THREE.Data3DTexture(d, N, N, N);
  t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
const RUIDO = criaRuido3D();
const TEMPO = { value: 0 };
const DPR_CENA = { value: 1 };
const TELA_PX = { value: new THREE.Vector2(1, 1) };   // tamanho da imagem do 3D em pixels (para a cor do fundo no fim do lote)     // tamanho dos pontos acompanha a resolução do 3D (1 = a resolução da versão 1)

// ruído simplex (Ashima Arts, MIT): só no relevo do terreno, calculado por vértice (barato)
const GLSL_SIMPLEX = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p){ return 0.55*snoise(p) + 0.3*snoise(p*2.03+7.1) + 0.15*snoise(p*4.11+3.3); }
`;
// ruído lido da textura (por pixel) e um sorteio barato
const GLSL_BASE = /* glsl */`
uniform highp sampler3D tRuido;
uniform float uTempo;
float ruidoT(vec3 p){ return texture(tRuido, p * 0.25).r * 2.0 - 1.0; }
float fbmT(vec3 p){ vec2 n = texture(tRuido, p * 0.25).rg * 2.0 - 1.0; return (n.x * 0.66 + n.y * 0.34) * 1.15; }
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;
// a frente de revelação: distância a um centro (com peso por eixo) mais ruído; uDraw = até onde o projeto já se
// desenhou, uFront = até onde já virou real
const GLSL_CAMPO = /* glsl */`
uniform vec3 uCenter, uPeso; uniform float uEsc, uAmp, uEscala;
float campo(vec3 p){ return length((p - uCenter) * uPeso) + fbmT(p * uEsc) * uAmp; }
`;
// o fim do lote: o chão real não acaba num recorte; ele se dissolve no fundo numa borda orgânica (a distância ao centro
// do lote, mais curta na frente, com ruído largo e fino), e nessa faixa o projeto volta (as linhas de construção)
const GLSL_BORDA = /* glsl */`
uniform vec2 uCentroLote, uNevoa, uTelaPx;
float bordaLote(vec2 xz){
  vec2 d = (xz - uCentroLote) * vec2(1.0, 1.25);
  return length(d) + fbmT(vec3(xz * 0.03, 1.3)) * 11.0 + ruidoT(vec3(xz * 0.14, 4.0)) * 2.6;
}
float fimDoLote(vec2 xz){ return smoothstep(uNevoa.x, uNevoa.y, bordaLote(xz)); }
// a cor do fundo (o mesmo degradê da cena) no pixel: o chão some nele sem deixar emenda
vec3 corDoFundo(){
  vec2 uv = gl_FragCoord.xy / uTelaPx;
  vec2 p = (uv - vec2(0.5, 0.58)) * vec2(uTelaPx.x / uTelaPx.y, 1.0);
  return mix(vec3(0.0105, 0.0265, 0.0370), vec3(0.0040, 0.0100, 0.0150), smoothstep(0.0, 1.15, length(p)));
}
`;
// energia do cursor lida do rastro (x = quanto passou ali, y = a borda que avança) e a malha de cálculo:
// triângulos equiláteros com nós que piscam devagar (linhas de 1 pixel, que somem quando ficam miúdas demais).
// O rastro é um mapa da peça vista de frente. Duas correções para ele valer em 3D:
//   - profundidade (uRastroProf): só vale perto do plano onde o cursor pinta; longe dele (a rua, o fundo das lojas,
//     as linhas que correm para o fundo) não acende nada;
//   - laterais (uDesdobra): uma face de lado lê o mapa no ponto "desdobrado", como se ela fosse a frente dobrada na
//     quina. A energia passa pela borda e continua na lateral com a mesma forma.
const GLSL_ENERGIA = /* glsl */`
uniform sampler2D tRastro; uniform vec4 uRastroCaixa; uniform float uMalhaLado;
uniform vec3 uRastroProf; uniform vec2 uDesdobra;
vec2 energiaEm(vec2 q, float z){
  vec2 uv = (q - uRastroCaixa.xy) * uRastroCaixa.zw;
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec2(0.0);
  vec2 e = texture2D(tRastro, uv).rg;
  float perto = 1.0 - smoothstep(uRastroProf.y, uRastroProf.z, abs(z - uRastroProf.x));
  return vec2(clamp(e.x, 0.0, 1.0), clamp(e.y * 1.6, 0.0, 1.0)) * perto;
}
vec2 energia(vec3 p){ return energiaEm(p.xy, p.z); }
// n = normal local da face (zero nas linhas e pontos, que não desdobram)
vec2 energiaN(vec3 p, vec3 n){ return energiaEm(p.xy + n.xy * max(uDesdobra.y - p.z, 0.0) * uDesdobra.x, p.z); }
vec2 malha(vec2 p, float lado){
  float h = lado * 0.8660254;
  vec3 t = vec3(p.y, dot(p, vec2(0.8660254, -0.5)), dot(p, vec2(-0.8660254, -0.5))) / h;
  vec3 w = fwidth(t) + 1e-5;
  vec3 dl = abs(fract(t + 0.5) - 0.5) / w;
  float linha = 1.0 - smoothstep(0.3, 1.2, min(dl.x, min(dl.y, dl.z)));
  float no = 1.0 - smoothstep(0.8, 2.3, length(abs(fract(t.xy + 0.5) - 0.5) / w.xy));
  float pisca = 0.5 + 0.5 * sin(uTempo * 1.6 + hash21(floor(t.xy + 0.5)) * 6.2832);
  float some = 1.0 - smoothstep(0.1, 0.26, max(w.x, w.y));
  return vec2(linha * 0.5, no * (0.45 + 0.55 * pisca)) * some;
}
// a malha no plano de cada face: de frente, o próprio xy; nas laterais do símbolo, o plano da lateral (a profundidade
// com x ou com y). Antes a lateral lia o xy da frente e os triângulos viravam listras paralelas.
vec2 malhaN(vec3 p, vec3 n, float lado){
  vec3 a = abs(n);
  if (uDesdobra.x <= 0.0 || a.z > 0.5) return malha(p.xy, lado);
  return malha(a.x > a.y ? p.zy : p.xz, lado);
}
`;

// tela cheia: um triângulo que cobre a tela (para os passos da imagem final e para o rastro)
const TELA_GEO = new THREE.BufferGeometry();
TELA_GEO.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
TELA_GEO.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const TELA_CAM = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const VERT_TELA = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
class Tela {
  constructor(mat) { this.malha = new THREE.Mesh(TELA_GEO, mat); this.malha.frustumCulled = false; }
  render(r) { r.render(this.malha, TELA_CAM); }
}
const passo = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT_TELA, fragmentShader: frag, depthTest: false, depthWrite: false, ...extra });

// Rastro: a energia do cursor. Um mapa 2D da peça (vista de frente) onde, a cada 1/60 s: o conteúdo escorre um texel
// num fluxo suave, se espalha para os vizinhos (a borda avança devagar), recebe o traço do cursor entre a posição
// anterior e a atual (mais largo quanto mais rápido o gesto) e enfraquece um pouco. O canal G guarda só o que cresceu
// (a borda que avança), que é o que brilha. Mesmo princípio da pedra do Igloo, adaptado ao latão e ao dourado.
const FRAG_RASTRO = /* glsl */`
uniform sampler2D tAnterior; uniform vec2 uTexel, uA, uB; uniform float uRaio, uAsp, uAmortece, uEspalha, uTempo;
varying vec2 vUv;
float segmento(vec2 p, vec2 a, vec2 b){
  vec2 pa = (p - a) * vec2(uAsp, 1.0), ba = (b - a) * vec2(uAsp, 1.0);
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0.0, 1.0);
  return length(pa - ba * h);
}
void main(){
  vec2 q = vUv * vec2(uAsp, 1.0) * 3.0;
  vec2 deriva = vec2(sin(q.y * 2.3 + uTempo * 0.7) + sin(q.x * 1.7 - uTempo * 0.45), cos(q.x * 2.1 - uTempo * 0.6) + cos(q.y * 1.3 + uTempo * 0.5)) * 0.5;
  vec2 uv = vUv + deriva * uTexel;
  vec2 o = uTexel * uEspalha;
  float l = texture2D(tAnterior, uv - vec2(o.x, 0.0)).r, r = texture2D(tAnterior, uv + vec2(o.x, 0.0)).r;
  float t = texture2D(tAnterior, uv + vec2(0.0, o.y)).r, b = texture2D(tAnterior, uv - vec2(0.0, o.y)).r;
  float v = max(max(l, r), max(t, b));
  float s = clamp(1.0 - segmento(vUv, uA, uB) / max(uRaio, 1e-5), 0.0, 1.0);
  v = min((v + s * s * s) * uAmortece, 1.0);
  gl_FragColor = vec4(v, v - texture2D(tAnterior, uv).r, 0.0, 1.0);
}`;
class Rastro {
  constructor({ caixa, texels, raio }) {
    const op = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rts = [new THREE.WebGLRenderTarget(texels[0], texels[1], op), new THREE.WebGLRenderTarget(texels[0], texels[1], op)];
    this.atual = 0;
    this.uniforme = { value: this.rts[0].texture };             // a textura que os materiais leem
    this.caixa = new THREE.Vector4(caixa[0], caixa[1], 1 / (caixa[2] - caixa[0]), 1 / (caixa[3] - caixa[1]));
    this.raio = raio;
    this.mat = passo(FRAG_RASTRO, { tAnterior: { value: null }, uTexel: { value: new THREE.Vector2(1 / texels[0], 1 / texels[1]) },
      uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uRaio: { value: 0 },
      uAsp: { value: (caixa[2] - caixa[0]) / (caixa[3] - caixa[1]) }, uAmortece: { value: 0.985 }, uEspalha: { value: 1 }, uTempo: TEMPO });
    this.tela = new Tela(this.mat);
    this.pos = new THREE.Vector2(); this.ult = new THREE.Vector2();
    this.alvoVel = 0; this.vel = 0; this.tMov = -9; this.tPasso = 0; this.dentro = false; this.entrou = false; this.limpo = false;
  }
  marca(x, y) {
    this.pos.set((x - this.caixa.x) * this.caixa.z, (y - this.caixa.y) * this.caixa.w);
    if (!this.dentro) this.entrou = true;
    this.dentro = true;
  }
  sai() { this.dentro = false; }
  limpa(r) {
    const cor = r.getClearColor(new THREE.Color()), a = r.getClearAlpha();
    r.setClearColor(0x000000, 0);
    for (const rt of this.rts) { r.setRenderTarget(rt); r.clear(); }
    r.setRenderTarget(null); r.setClearColor(cor, a);
  }
  atualiza(r, t) {
    const dtq = t - this.tPasso;
    if (dtq < 0.0155) return;
    this.tPasso = t;
    const k = Math.min(dtq, 0.05) / 0.0155;                     // o mesmo ritmo em qualquer taxa de quadros
    let d = this.pos.distanceTo(this.ult);
    if (d > 1e-5) this.tMov = t;
    if (this.entrou || !this.dentro || d > 0.3 || t - this.tMov > 0.15) { this.ult.copy(this.pos); this.alvoVel = 0; d = 0; this.entrou = false; }
    this.alvoVel = Math.min(1, Math.max(0, (this.alvoVel + d * 6) * Math.pow(0.88, k)));
    this.vel += (1 - Math.pow(1 - this.alvoVel, 4) - this.vel) * Math.min(1, 0.1 * k);
    if (this.vel < 0.002 && t - this.tMov > 4) { if (!this.limpo) { this.limpa(r); this.limpo = true; } return; }
    this.limpo = false;
    const U = this.mat.uniforms;
    U.uA.value.copy(this.ult); U.uB.value.copy(this.pos);
    U.uRaio.value = this.raio * THREE.MathUtils.smoothstep(this.vel, 0.1, 1.0);
    U.uAmortece.value = Math.pow(0.985, k);
    U.uEspalha.value = Math.min(2, k);
    U.tAnterior.value = this.rts[this.atual].texture;
    this.atual ^= 1;
    r.setRenderTarget(this.rts[this.atual]); this.tela.render(r); r.setRenderTarget(null);
    this.uniforme.value = this.rts[this.atual].texture;
    this.ult.copy(this.pos);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// 3. Camadas de cada forma, todas lendo a mesma frente. Projeto: arestas com falhas que se fecham, linhas de construção
//    que passam dos vértices, faces meio formadas (cortes em camadas e grade de pontos) e nuvem de pontos. Real: o
//    material de verdade, com a borda em brasa. A energia do cursor acende a malha nas duas.
// ---------------------------------------------------------------------------------------------------------------------
function uniformes(o) {
  return {
    uTempo: TEMPO, tRuido: { value: RUIDO }, uDpr: DPR_CENA,
    tRastro: o.rastro.uniforme, uRastroCaixa: { value: o.rastro.caixa }, uMalhaLado: { value: o.malha },
    uRastroProf: { value: new THREE.Vector3(...(o.prof || [0, 1e4, 2e4])) }, uDesdobra: { value: new THREE.Vector2(...(o.desdobra || [0, 0])) },
    uAro: { value: AJUSTE.energia.aro }, uMalhaAro: { value: AJUSTE.energia.malhaAro }, uMalhaDentro: { value: AJUSTE.energia.malhaDentro },
    uPolimento: { value: AJUSTE.energia.polimento }, uMascaraNormal: { value: o.mascaraNormal ? 1 : 0 },
    uEscala: { value: o.escala }, uPeso: { value: new THREE.Vector3(...(o.peso || [1, 1, 1])) }, uDraw: { value: -1 }, uFront: { value: -1 },
    uCenter: { value: o.centro }, uEsc: { value: o.freq }, uAmp: { value: o.ruido }, uCorte: { value: o.corte },
    uGrade: { value: o.grade }, uNoReal: { value: o.noReal }, uFaces: { value: o.faces }, uAlfa: { value: 1 },
    uTamanho: { value: o.tamanho }, uGanho: { value: o.ganho ?? 1 }, uOuro: { value: AJUSTE.ouro }, uTraco: { value: AJUSTE.traco },
    uFim: { value: new THREE.Vector2(...(o.fim || [1e4, 2e4])) }, uNevoa: { value: new THREE.Vector2(...(o.nevoa || [1e4, 2e4])) },
    uCentroLote: { value: new THREE.Vector2(...(o.lote || [0, 0])) }, uNevoaCor: { value: new THREE.Color(AJUSTE.fundo) }, uTelaPx: TELA_PX,
  };
}
const VERT = /* glsl */`attribute float aPonta; attribute float aRnd; varying float vPonta; varying float vRnd;
  varying vec3 vL; varying vec3 vW; varying vec3 vN; varying vec3 vNL; uniform float uTamanho, uDpr;
  void main(){ vL = position; vNL = normal; vPonta = aPonta; vRnd = aRnd; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal + vec3(0.0, 0.0, 1e-5)); vec4 mv = viewMatrix * w; gl_Position = projectionMatrix * mv;
    gl_PointSize = uTamanho * uDpr * (1.0 + aRnd) / max(-mv.z, 0.1); }`;
const CAB = GLSL_BASE + GLSL_CAMPO + GLSL_BORDA + GLSL_ENERGIA + /* glsl */`
  uniform float uDraw, uFront, uCorte, uGrade, uNoReal, uFaces, uAlfa, uGanho, uMascaraNormal;
  uniform vec3 uOuro, uTraco; uniform vec2 uFim;
  varying vec3 vL; varying vec3 vW; varying vec3 vN; varying vec3 vNL; varying float vPonta; varying float vRnd;
  float longe(){ return 1.0 - smoothstep(uFim.x, uFim.y, length(vW.xz - uCentroLote)); }
  float mascaraE(){ return mix(1.0, smoothstep(0.4, 0.8, abs(vN.z)), uMascaraNormal); }`;
const aditivo = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

function materialAresta(U) {
  return new THREE.ShaderMaterial({ ...aditivo, uniforms: U, vertexShader: VERT, fragmentShader: CAB + /* glsl */`void main(){
    float f = campo(vL);
    if (f > uDraw) discard;
    float dd = uDraw - f, ds = uFront - f;
    float lim = 0.32 - 0.32 * smoothstep(0.0, 0.9 * uEscala, dd);                // falhas que se fecham devagar (sem degraus)
    float falha = smoothstep(lim - 0.06, lim + 0.06, ruidoT(vL * (9.0 / uEscala)) * 0.5 + 0.5);
    float desenho = 1.0 - smoothstep(0.0, 0.16 * uEscala, dd);
    float brasa = 1.0 - smoothstep(0.0, 0.22 * uEscala, abs(ds));
    float real = smoothstep(0.02 * uEscala, 0.5 * uEscala, ds) * (1.0 - smoothstep(uNevoa.x - 10.0, uNevoa.y - 8.0, bordaLote(vW.xz)));   // no fim do lote, o traço volta a ser projeto
    vec2 e = energia(vL) * mascaraE();
    float acende = max(desenho, brasa);
    vec3 base = mix(uTraco * 0.6, uOuro * 0.85, real);
    vec3 c = mix(base, uOuro, max(acende, e.x)) * (1.0 + 1.3 * acende * uGanho) + uOuro * e.y * 0.45;   // a energia só aquece a linha
    float a = (mix(0.65 * falha, uNoReal, real) + acende * 0.45 * uGanho + e.x * 0.1 + e.y * 0.2) * uAlfa * longe();
    gl_FragColor = vec4(c * a, a);
  }` });
}
function materialConstrucao(U) {
  return new THREE.ShaderMaterial({ ...aditivo, uniforms: U, vertexShader: VERT, fragmentShader: CAB + /* glsl */`void main(){
    float f = campo(vL);
    if (f > uDraw) discard;
    float some = max(1.0 - smoothstep(-0.25 * uEscala, 0.15 * uEscala, uFront - f), smoothstep(uNevoa.x - 10.0, uNevoa.y - 8.0, bordaLote(vW.xz)) * 0.8);
    float a = (1.0 - vPonta) * 0.55 * some * uAlfa * longe();
    gl_FragColor = vec4(uTraco * a, a);
  }` });
}
function materialProjeto(U) {
  return new THREE.ShaderMaterial({ ...aditivo, side: THREE.DoubleSide, uniforms: U, vertexShader: VERT, fragmentShader: CAB + /* glsl */`void main(){
    float f = campo(vL);
    if (f > uDraw || f < uFront) discard;
    float dd = uDraw - f;
    float trecho = smoothstep(0.15, 0.35, ruidoT(vL * (2.6 / uEscala) + 4.0) * 0.5 + 0.5 + dd / uEscala * 0.25 - 0.25);
    float k = vL.y * uCorte, kz = vL.z * uCorte * 0.8;
    float corte = (1.0 - min(abs(fract(k - 0.5) - 0.5) / fwidth(k), 1.0)) * (1.0 - smoothstep(0.3, 0.7, fwidth(k)));
    float corteZ = (1.0 - min(abs(fract(kz - 0.5) - 0.5) / fwidth(kz), 1.0)) * (1.0 - smoothstep(0.3, 0.7, fwidth(kz)));
    vec3 an = abs(vN); vec2 gp = (an.y > 0.7 ? vL.xz : (an.x > an.z ? vL.zy : vL.xy)) * uGrade;
    float ponto = (1.0 - smoothstep(0.05, 0.11, length(fract(gp) - 0.5))) * (1.0 - smoothstep(0.15, 0.4, max(fwidth(gp.x), fwidth(gp.y))));
    vec3 v = normalize(cameraPosition - vW);
    float fres = 1.0 - abs(dot(vN, v)); fres *= fres;
    float brasa = 1.0 - smoothstep(0.0, 0.3 * uEscala, f - uFront);
    vec2 e = energiaN(vL, vNL) * mascaraE();
    vec2 mm = malhaN(vL, vNL, uMalhaLado);
    vec3 cor = mix(uTraco, uOuro, max(brasa, min(1.0, e.x + e.y)));
    float a = (trecho * (corte * 0.5 + corteZ * 0.16 + ponto * 0.05 + fres * 0.06) * uFaces + brasa * 0.12
              + (mm.x + mm.y) * (e.y * 1.4 + e.x * e.x * 0.5) + e.y * 0.18) * uAlfa * longe();
    gl_FragColor = vec4(cor * a, a);
  }` });
}
function materialPontos(U) {
  return new THREE.ShaderMaterial({ ...aditivo, uniforms: U, vertexShader: VERT, fragmentShader: CAB + /* glsl */`void main(){
    float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard;
    float f = campo(vL);
    if (f > uDraw) discard;
    float some = 1.0 - smoothstep(-0.1 * uEscala, 0.25 * uEscala, uFront - f);
    float pisca = 0.55 + 0.45 * sin(uTempo * (0.8 + vRnd * 1.4) + vRnd * 30.0);
    vec2 e = energia(vL) * mascaraE();
    float a = (some * (0.10 + 0.16 * pisca) + e.y * 0.3) * (1.0 - smoothstep(0.2, 0.5, r)) * uAlfa * longe();
    gl_FragColor = vec4(mix(mix(uTraco, uOuro, 0.25), uOuro, min(1.0, e.x + e.y)) * a, a);
  }` });
}
// injeta a revelação num material físico do Three (o "real"): some onde ainda é projeto, brasa na frente, energia do
// cursor (polimento + malha + borda que avança), névoa no fim do lote e antisserrilhado no reflexo
const CAB_REAL = GLSL_BASE + GLSL_CAMPO + GLSL_BORDA + GLSL_ENERGIA + /* glsl */`
  uniform float uDraw, uFront, uAro, uMalhaAro, uMalhaDentro, uPolimento, uMascaraNormal;
  uniform vec3 uOuro, uNevoaCor;
  varying vec3 vL; varying vec3 vLN; varying vec3 vWp;`;
function injetaReal(m, U, op = {}) {
  const brilho = (op.brilho ?? 3.4).toFixed(2);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, op.uniforms || {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vL; varying vec3 vLN; varying vec3 vWp;\n${op.atributos || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvL = position; vLN = normal; vWp = (modelMatrix * vec4(position, 1.0)).xyz;\n${op.vertice || ''}`);
    let f = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${CAB_REAL}\n${op.cabecalho || ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float fR = campo(vL);
        float dR = uFront - fR;
        if (fR > uDraw || dR < 0.0) discard;
        float kBrasa = 1.0;
        ${op.antes || ''}
        float brasaR = (1.0 - smoothstep(0.0, 0.11 * uEscala, dR)) * kBrasa;
        float calor = (1.0 - smoothstep(0.0, 0.5 * uEscala, dR)) * kBrasa;
        float mE = mix(1.0, smoothstep(0.4, 0.8, abs(normalize(vLN).z)), uMascaraNormal);
        vec2 eR = energiaN(vL, normalize(vLN)) * mE;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${op.cor || ''}\ndiffuseColor.rgb = mix(diffuseColor.rgb, uOuro, calor * 0.3);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${op.rugosidade || ''}\nroughnessFactor = mix(roughnessFactor, ${op.polido || '0.14'}, eR.x * uPolimento);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${op.especularAA ? '{ vec3 nx = dFdx(normal), ny = dFdy(normal); float va = 0.15 * (dot(nx, nx) + dot(ny, ny)); roughnessFactor = sqrt(clamp(roughnessFactor * roughnessFactor + min(2.0 * va, 0.2), 0.0, 1.0)); }' : ''}
        ${op.emissivo || ''}
        vec2 mR = malhaN(vL, normalize(vLN), uMalhaLado);
        float luzE = eR.y * uAro + (mR.x + mR.y) * (eR.y * uMalhaAro + eR.x * eR.x * uMalhaDentro);
        totalEmissiveRadiance += uOuro * (brasaR * ${brilho} + calor * 0.1 + luzE);`);
    if (op.metal) f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${op.metal}`);
    if (op.relevoEnergia) f = f.replace('#include <normal_fragment_maps>', `#ifdef USE_BUMPMAP
        normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd() * (1.0 - eR.x * 0.85) * (${op.relevoFator || '1.0'}), faceDirection );
      #endif`);
    if (op.nevoa) f = f.replace('#include <dithering_fragment>', `#include <dithering_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, corDoFundo(), fimDoLote(vWp.xz));`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'real:' + (op.chave || 'padrao');
  return m;
}
// a sombra também respeita a revelação (o que ainda é projeto não faz sombra)
function profundidadeComRevelacao(U) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;\nuniform float uFront;\n' + GLSL_BASE + GLSL_CAMPO)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (campo(vL) > uFront) discard;');
  };
  m.customProgramCacheKey = () => 'profundidade-revelacao';
  return m;
}
// linhas de construção: prolongamentos que passam dos vértices (o desenho de arquiteto em obra)
function linhasDeConstrucao(p, semente, escala, chance = 0.55) {
  const out = [], ponta = [];
  let s = semente;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), f = new THREE.Vector3();
  for (let i = 0; i < p.length; i += 6) {
    a.set(p[i], p[i + 1], p[i + 2]); b.set(p[i + 3], p[i + 4], p[i + 5]);
    if (a.distanceTo(b) < 0.05 * escala) continue;
    d.subVectors(b, a).normalize();
    for (const [o, sinal] of [[a, -1], [b, 1]]) {
      if (rnd() > chance) continue;
      f.copy(o).addScaledVector(d, sinal * (0.08 + rnd() * rnd() * 0.9) * escala);
      out.push(o.x, o.y, o.z, f.x, f.y, f.z);
      ponta.push(0, 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.setAttribute('aPonta', new THREE.Float32BufferAttribute(ponta, 1));
  return g;
}
// pontos sorteados na superfície, pela área de cada triângulo
function pontosDaSuperficie(geo, n, semente = 3) {
  const P = geo.attributes.position, I = geo.index, tri = (I ? I.count : P.count) / 3;
  const acum = new Float32Array(tri), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const v = (k) => (I ? I.getX(k) : k);
  let total = 0;
  for (let i = 0; i < tri; i++) {
    a.fromBufferAttribute(P, v(i * 3)); b.fromBufferAttribute(P, v(i * 3 + 1)); c.fromBufferAttribute(P, v(i * 3 + 2));
    total += b.sub(a).cross(c.sub(a)).length() * 0.5; acum[i] = total;
  }
  let s = semente;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const pos = new Float32Array(n * 3), aleat = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const r = rnd() * total;
    let lo = 0, hi = tri - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (acum[m] < r) lo = m + 1; else hi = m; }
    a.fromBufferAttribute(P, v(lo * 3)); b.fromBufferAttribute(P, v(lo * 3 + 1)); c.fromBufferAttribute(P, v(lo * 3 + 2));
    let u = rnd(), w = rnd(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
    pos[k * 3] = a.x + (b.x - a.x) * u + (c.x - a.x) * w;
    pos[k * 3 + 1] = a.y + (b.y - a.y) * u + (c.y - a.y) * w;
    pos[k * 3 + 2] = a.z + (b.z - a.z) * u + (c.z - a.z) * w;
    aleat[k] = rnd();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aRnd', new THREE.BufferAttribute(aleat, 1));
  return g;
}
function nuvemDePontos(pos, semente = 5) {
  const g = new THREE.BufferGeometry(), n = pos.length / 3, aleat = new Float32Array(n);
  let s = semente;
  for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; aleat[i] = s / 2147483647; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aRnd', new THREE.BufferAttribute(aleat, 1));
  return g;
}
const linhas = (pos) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return g; };
// monta as camadas de projeto de uma geometria (o real é montado à parte)
function camadasDeProjeto({ faces, arestas, pontos }, U, op) {
  const projeto = new THREE.Mesh(faces, materialProjeto(U));
  const ar = new THREE.LineSegments(arestas, materialAresta(U));
  const guias = new THREE.LineSegments(linhasDeConstrucao(arestas.attributes.position.array, op.semente ?? 7, op.escala, op.chanceGuia ?? 0.55), materialConstrucao(U));
  const pt = new THREE.Points(pontos, materialPontos(U));
  projeto.renderOrder = 1; guias.renderOrder = 2; pt.renderOrder = 2; ar.renderOrder = 3;
  const todos = [projeto, ar, guias, pt];
  for (const o of todos) o.frustumCulled = false;
  return { projeto, arestas: ar, guias, pontos: pt, todos };
}

// ---------------------------------------------------------------------------------------------------------------------
// 4. Fundo (degradê azul-escuro com um respiro de luz, sem horizonte), terreno em curvas de nível e poeira de luz
// ---------------------------------------------------------------------------------------------------------------------
function fundoGradiente() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
    uniforms: { uAsp: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
    fragmentShader: /* glsl */`uniform float uAsp; varying vec2 vUv;
      void main(){
        vec2 p = (vUv - vec2(0.5, 0.58)) * vec2(uAsp, 1.0);
        gl_FragColor = vec4(mix(vec3(0.0105, 0.0265, 0.0370), vec3(0.0040, 0.0100, 0.0150), smoothstep(0.0, 1.15, length(p))), 1.0);
      }` }));
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}
// terreno: só curvas de nível (uma a cada 1/uCurva, mestras mais fortes), pontos e a frente dourada que o revela
function criaTerreno(op) {
  const mat = new THREE.ShaderMaterial({ ...aditivo,
    uniforms: { uOuro: { value: AJUSTE.ouro }, uTraco: { value: AJUSTE.traco }, uRaio: { value: 0 }, uCurva: { value: op.curva },
      uMestra: { value: op.mestra }, uPontos: { value: op.pontos }, uLonge: { value: op.longe }, uFrente: { value: op.frente },
      uBorda: { value: op.tamanho / 2 }, uForca: { value: 1 }, uPerto: { value: new THREE.Vector2(...(op.perto || [0, 0.001])) } },
    vertexShader: GLSL_SIMPLEX + `varying float vH; varying vec3 vW; ${op.relevo}
      void main(){ vec3 p = position; float h = relevo(p.xy); p.z += h; vH = h;
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`uniform vec3 uOuro, uTraco; uniform float uRaio, uCurva, uMestra, uPontos, uLonge, uFrente, uBorda, uForca; uniform vec2 uPerto;
      varying float vH; varying vec3 vW;
      void main(){
        float r = length(vW.xz);
        float k = vH * uCurva;
        float linha = (1.0 - min(abs(fract(k - 0.5) - 0.5) / fwidth(k), 1.0)) * (1.0 - smoothstep(0.25, 0.8, fwidth(k)));
        float k5 = vH * uMestra;
        float mestra = (1.0 - min(abs(fract(k5 - 0.5) - 0.5) / (fwidth(k5) * 1.4), 1.0)) * (1.0 - smoothstep(0.3, 0.9, fwidth(k5)));
        vec2 g = fract(vW.xz * uPontos) - 0.5;
        float ponto = (1.0 - smoothstep(0.02, 0.05, length(g))) * (1.0 - smoothstep(0.15, 0.45, fwidth(vW.x * uPontos) + fwidth(vW.z * uPontos)));
        float plano = smoothstep(0.4 / uCurva, 2.2 / uCurva, vH);       // onde o relevo é baixo as curvas entram aos poucos (sem pedaços soltos)
        float perto = smoothstep(uPerto.x, uPerto.y, length(vW - cameraPosition));   // perto da câmera as curvas somem (ficavam quebradas)
        linha *= plano; mestra *= plano;
        float revela = 1.0 - smoothstep(uRaio - uFrente * 2.0, uRaio, r);
        float q = (r - uRaio) / uFrente;
        float frente = exp(-q * q) * step(0.001, uRaio);
        float longe = exp(-r * uLonge) * smoothstep(0.05, 0.2, abs(normalize(vW - cameraPosition).y));
        float borda = 1.0 - smoothstep(uBorda * 0.7, uBorda, max(abs(vW.x), abs(vW.z)));
        vec3 c = uTraco * linha * 0.6 + uOuro * mestra * 0.9 + uTraco * ponto * 0.3 + uOuro * (linha + mestra) * frente * 0.8;
        float a = (linha * 0.4 + mestra * 0.55 + ponto * 0.25) * revela * longe * borda * perto * uForca;
        gl_FragColor = vec4(c * a, a);
      }` });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(op.tamanho, op.tamanho, op.segs, op.segs), mat);
  m.rotation.x = -Math.PI / 2; m.position.y = op.y; m.frustumCulled = false;
  return m;
}
// poeira de luz suspensa (não estrelas): macia, morna, subindo devagar
function criaPoeira(op) {
  const n = CELULAR ? Math.round(op.n * 0.5) : op.n;
  const pos = new Float32Array(n * 3), rnd = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(Math.random()) * op.raio, a = Math.random() * Math.PI * 2;
    pos.set([Math.cos(a) * r + op.cx, op.y0 + Math.random() * op.altura, Math.sin(a) * r + op.cz], i * 3); rnd[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ ...aditivo, uniforms: { uTempo: TEMPO, uDpr: DPR_CENA, uOuro: { value: AJUSTE.ouro },
      uTam: { value: op.tamanho }, uAlt: { value: op.altura }, uVel: { value: op.velocidade } },
    vertexShader: /* glsl */`attribute float aRnd; varying float vR; uniform float uTempo, uTam, uAlt, uVel, uDpr;
      void main(){ vec3 p = position; p.y += mod(uTempo * uVel * (0.4 + aRnd) + aRnd * uAlt, uAlt) - uAlt * 0.5;
        p.x += sin(uTempo * 0.3 + aRnd * 20.0) * uVel * 3.0; vR = aRnd;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + aRnd * 5.0) * uTam * uDpr / max(-mv.z, 0.1); }`,
    fragmentShader: /* glsl */`uniform vec3 uOuro; varying float vR;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.0, d) * (0.12 + vR * 0.2);
        gl_FragColor = vec4(mix(vec3(0.85, 0.8, 0.72), uOuro, 0.5) * a, a); }` }));
  p.frustumCulled = false;
  return p;
}

// ---------------------------------------------------------------------------------------------------------------------
// 5. Cena do prédio (abertura, propósito e chamada final): o mesmo empreendimento do rodapé e do vídeo, à noite, com
//    as lojas acesas. Um material só para todo o opaco (a categoria de cada vértice escolhe cor, rugosidade e detalhe):
//    uma chamada de desenho e um shader no lugar de onze. A luz das vitrines na calçada é calculada no próprio material.
// ---------------------------------------------------------------------------------------------------------------------
const PRED = { cena: new THREE.Scene(), camera: new THREE.PerspectiveCamera(30, 1, 0.5, 1500), pronto: false, sombraPendente: 0,
  alvo: new THREE.Vector3(), lote: [0, -6] };
PRED.cena.background = new THREE.Color(AJUSTE.fundo);
PRED.fundo = fundoGradiente(); PRED.cena.add(PRED.fundo);
PRED.rastro = new Rastro({ caixa: [-25, -2, 25, 16], texels: [400, 144], raio: AJUSTE.energia.raioPredio });
PRED.U = uniformes({ rastro: PRED.rastro, malha: 0.9, mascaraNormal: true, prof: AJUSTE.energia.fachada, escala: AJUSTE.predio.escala,
  centro: new THREE.Vector3(...AJUSTE.predio.centro), freq: AJUSTE.predio.freq, ruido: AJUSTE.predio.ruido, corte: 2.0, grade: 2.5,
  noReal: 0.05, faces: 0.55, tamanho: 150, ganho: AJUSTE.predio.ganho, peso: [1, 0.3, 0.62], fim: [36, 74], nevoa: AJUSTE.predio.lote, lote: PRED.lote });
PRED.Uviz = { ...PRED.U, uFront: { value: -1e4 }, uFaces: { value: 0.25 }, uAlfa: { value: 0.45 } };   // vizinhos: só projeto
PRED.terreno = criaTerreno({ tamanho: 640, segs: CELULAR ? 240 : 300, perto: CELULAR ? [95, 150] : [30, 60], y: -0.08, curva: 1.0, mestra: 0.2, pontos: 0.5, longe: 0.008, frente: 9,
  relevo: /* glsl */`float relevo(vec2 p){
    float r = length(p);
    float mascara = smoothstep(55.0, 130.0, r);                   // o lote plano no meio, os morros em volta
    float crista = 1.0 - abs(snoise(vec3(p * 0.010, 3.0)));
    return (crista * crista * 38.0 + fbm(vec3(p * 0.018, 9.0)) * 12.0) * mascara;
  }` });
PRED.cena.add(PRED.terreno);
PRED.poeira = criaPoeira({ n: 700, raio: 75, cx: 0, cz: 0, y0: 0, altura: 32, tamanho: 120, velocidade: 0.35 });
PRED.cena.add(PRED.poeira);

// ambiente da hora azul (o reflexo no vidro e no metal): céu escuro, horizonte frio e o brilho morno da cidade
function ambienteNoite(pm) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`varying vec3 vD; void main(){ float h = vD.y;
      vec3 ceu = mix(vec3(0.06, 0.13, 0.19), vec3(0.01, 0.025, 0.04), smoothstep(0.0, 0.7, h));
      vec3 c = h > 0.0 ? ceu : vec3(0.02, 0.018, 0.016);
      c += vec3(0.6, 0.36, 0.18) * 0.3 * exp(-abs(h) * 12.0);
      gl_FragColor = vec4(c, 1.0); }` })));
  return pm.fromScene(s, 0.02).texture;
}
// luz da noite: céu frio de cima (com sombra) e o rebote quente do chão
function luzesDoPredio() {
  const c = PRED.cena;
  c.add(new THREE.HemisphereLight('#4A6B85', '#2A2219', 0.48));
  const lua = new THREE.DirectionalLight('#A9BFD6', 0.6);
  lua.position.set(-30, 55, 35); lua.target.position.set(0, 0, -4);
  lua.castShadow = true; lua.shadow.mapSize.set(CELULAR ? 1024 : 2048, CELULAR ? 1024 : 2048);
  Object.assign(lua.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 160 });
  lua.shadow.bias = -0.0004; lua.shadow.normalBias = 0.03;
  c.add(lua, lua.target);
}
// cor e acabamento de cada categoria (os nomes são os do Blender; a ordem vem do pacote do modelo)
const CATEGORIAS = {
  concreto: { c: '#D9D4CB', rug: 0.86 }, painel: { c: '#D3CEC5', rug: 0.84 }, madeira: { c: '#9A7352', rug: 0.55 },
  metal: { c: '#3B3128', rug: 0.38, met: 1 }, calcada: { c: '#A39E95', rug: 0.9 }, asfalto: { c: '#2A2A2C', rug: 0.95 },
  pintura: { c: '#C9A441', rug: 0.6 }, terra: { c: '#3A2E25', rug: 1 }, interior: { blender: true, rug: 0.7 },
  lampada: { c: '#FFE6C2', rug: 0.5 }, vidro: { c: '#C4D3D8', rug: 0.04 }, vizinho: { c: '#777777', rug: 0.9 },
};
// o pacote do modelo: JSON com o binário comprimido (gzip) em base64, aberto aqui com o descompressor do navegador
async function baixaPacote(url, aoProgresso) {
  const resp = await fetch(url);
  const total = +resp.headers.get('content-length') || 0;
  let texto;
  if (resp.body && total > 0) {
    const leitor = resp.body.getReader(), partes = [];
    let recebido = 0;
    for (;;) { const { done, value } = await leitor.read(); if (done) break; partes.push(value); recebido += value.length; aoProgresso(Math.min(1, recebido / total)); }
    const tudo = new Uint8Array(recebido);
    let o = 0; for (const p of partes) { tudo.set(p, o); o += p.length; }
    texto = new TextDecoder().decode(tudo);
  } else texto = await resp.text();
  aoProgresso(1);
  const pacote = JSON.parse(texto);
  const b = atob(pacote.bin), gz = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) gz[i] = b.charCodeAt(i);
  const cru = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return { meta: pacote.meta, cru };
}
function montaPredio({ meta, cru }) {
  const TIPOS = { int16: Int16Array, int8: Int8Array, uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array };
  const arr = (nome) => { const a = meta.arrays[nome]; return new TIPOS[a.tipo](cru, a.off, a.n); };
  const C = meta.centro, M = meta.meia;
  const pos = (nome) => {
    const q = arr(nome), out = new Float32Array(q.length);
    for (let i = 0; i < q.length; i += 3) { out[i] = q[i] / 32767 * M[0] + C[0]; out[i + 1] = q[i + 1] / 32767 * M[1] + C[1]; out[i + 2] = q[i + 2] / 32767 * M[2] + C[2]; }
    return out;
  };
  const geo = (p, n, ix) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos(p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(arr(n), 3, true));
    g.setIndex(new THREE.BufferAttribute(arr(ix), 1));
    return g;
  };
  const info = PRED.info = meta.info;
  const CI = Object.fromEntries(meta.cats.map((n, i) => [n, i]));
  // opaco: cor e acabamento por vértice
  const gOp = geo('opaco_pos', 'opaco_nor', 'opaco_idx');
  const cats = arr('opaco_cat'), corB = arr('opaco_cor'), nV = cats.length;
  const cor = new Float32Array(nV * 3), acab = new Uint8Array(nV * 4), tmp = new THREE.Color();
  const tabela = meta.cats.map((n) => { const t = CATEGORIAS[n] || CATEGORIAS.concreto; return { ...t, cor: t.c ? new THREE.Color(t.c) : null }; });
  for (let i = 0; i < nV; i++) {
    const k = cats[i], t = tabela[k];
    if (t.blender) tmp.setRGB(corB[i * 3] / 255, corB[i * 3 + 1] / 255, corB[i * 3 + 2] / 255, THREE.SRGBColorSpace); else tmp.copy(t.cor);
    cor[i * 3] = tmp.r; cor[i * 3 + 1] = tmp.g; cor[i * 3 + 2] = tmp.b;
    acab[i * 4] = Math.round(t.rug * 255); acab[i * 4 + 1] = Math.round((t.met || 0) * 255); acab[i * 4 + 3] = k;
  }
  gOp.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  gOp.setAttribute('aMat', new THREE.BufferAttribute(acab, 4, true));
  // a calçada e os pilares (para a luz das vitrines)
  let yCalcada = 0;
  const P = gOp.attributes.position.array;
  for (let i = 0; i < nV; i++) if (cats[i] === CI.calcada && P[i * 3 + 2] > 0.5 && P[i * 3 + 2] < 6) yCalcada = Math.max(yCalcada, P[i * 3 + 1]);
  const px = info.pilares_x;
  const pil = `const float PIL[${px.length}] = float[${px.length}](${px.map((v) => v.toFixed(3)).join(',')});`;
  const ext = [CI.concreto, CI.painel, CI.madeira, CI.metal, CI.calcada, CI.asfalto, CI.pintura, CI.terra].map((k) => `cat == ${k}`).join(' || ');
  const mat = injetaReal(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.9 }), PRED.U, {
    chave: 'predio', brilho: AJUSTE.predio.brilho, nevoa: true, especularAA: true,
    uniforms: { uVitrine: { value: AJUSTE.predio.vitrine } },
    atributos: 'attribute vec4 aMat; varying vec4 vMat;', vertice: 'vMat = aMat;',
    cabecalho: `varying vec4 vMat; uniform float uVitrine; ${pil}
      // luz das vitrines: forte junto ao vidro, caindo para a rua; recortada pelos pilares; só no térreo
      float vitrine(vec3 p, vec3 n){
        float vao = 0.0;
        for (int i = 0; i < ${px.length - 1}; i++) vao = max(vao, smoothstep(PIL[i] + 0.35, PIL[i] + 1.6, p.x) * (1.0 - smoothstep(PIL[i + 1] - 1.6, PIL[i + 1] - 0.35, p.x)));
        float z = p.z + 1.1;
        float cai = exp(-max(z, 0.0) * 0.42) * step(-0.2, z) * (1.0 - smoothstep(${(info.forro_terreo - 0.4).toFixed(2)}, ${(info.forro_terreo + 0.2).toFixed(2)}, p.y));
        float viradoRua = max(n.y, 0.0) + max(n.z, 0.0) * 0.6 + abs(n.x) * 0.35;
        return vao * cai * viradoRua * step(abs(p.x), ${(info.L / 2 + 1).toFixed(2)});
      }`,
    antes: `int cat = int(vMat.w * 255.0 + 0.5); kBrasa = (cat == ${CI.calcada} || cat == ${CI.asfalto}) ? 0.45 : 1.0;`,
    cor: /* glsl */`
      if (cat == ${CI.concreto}) { diffuseColor.rgb *= 0.9 + 0.14 * (fbmT(vL * 0.55) * 0.5 + 0.5); }
      else if (cat == ${CI.painel}) { float jt = vL.y / 1.25; float j = abs(fract(jt + 0.5) - 0.5) / max(fwidth(jt), 1e-4);
        diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.5, 1.5, j) + smoothstep(0.08, 0.2, fwidth(jt))) ; diffuseColor.rgb *= 0.92 + 0.12 * (fbmT(vL * 0.6) * 0.5 + 0.5); }
      else if (cat == ${CI.calcada}) { vec2 gq = vL.xz / 0.6; vec2 dq = abs(fract(gq) - 0.5) / max(fwidth(gq), vec2(1e-4));
        float junta = (1.0 - smoothstep(0.5, 1.5, min(0.5 / max(fwidth(gq.x), 1e-4) - dq.x, 0.5 / max(fwidth(gq.y), 1e-4) - dq.y))) * (1.0 - smoothstep(0.1, 0.3, max(fwidth(gq.x), fwidth(gq.y))));
        diffuseColor.rgb *= (1.0 - junta * 0.3) * (0.92 + 0.1 * (fbmT(vL * 0.4) * 0.5 + 0.5)); }
      else if (cat == ${CI.asfalto}) { diffuseColor.rgb *= 0.85 + 0.3 * (ruidoT(vL * 3.0) * 0.5 + 0.5); }
      else if (cat == ${CI.madeira}) { diffuseColor.rgb *= 0.86 + 0.18 * ruidoT(vec3(vL.x * 0.6, vL.y * 6.0, vL.z * 6.0)); }`,
    rugosidade: 'roughnessFactor = vMat.x;',
    metal: 'metalnessFactor = vMat.y;',
    emissivo: /* glsl */`
      if (cat == ${CI.lampada}) totalEmissiveRadiance += vec3(1.0, 0.58, 0.22) * 5.5;
      else if (cat == ${CI.interior}) totalEmissiveRadiance += vColor.rgb * vec3(1.0, 0.86, 0.68) * 0.42;
      if (${ext}) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.66, 0.38) * vitrine(vL, normalize(vLN)) * uVitrine;`,
  });
  const grupo = new THREE.Group();
  const opaco = new THREE.Mesh(gOp, mat);
  opaco.castShadow = opaco.receiveShadow = true; opaco.customDepthMaterial = profundidadeComRevelacao(PRED.U); opaco.frustumCulled = false;
  const vidro = new THREE.Mesh(geo('vidro_pos', 'vidro_nor', 'vidro_idx'), injetaReal(new THREE.MeshPhysicalMaterial({ color: '#C4D3D8', roughness: 0.04,
    metalness: 0, transparent: true, opacity: 0.2, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }), PRED.U, { chave: 'vidro', brilho: 1.5 }));
  vidro.renderOrder = 4; vidro.frustumCulled = false;
  grupo.add(opaco, vidro);
  // projeto: as faces reaproveitam a mesma geometria do opaco; arestas e pontos vêm prontos do pacote
  const pontos = nuvemDePontos(pos('pontos'), 11);
  if (CELULAR) pontos.setDrawRange(0, 4000);
  const camadas = camadasDeProjeto({ faces: gOp, arestas: linhas(pos('arestas')), pontos }, PRED.U, { escala: AJUSTE.predio.escala, semente: 11, chanceGuia: 0.18 });
  camadas.todos.forEach((o) => grupo.add(o));
  if (!CELULAR) {                                              // vizinhos: contexto da cidade, só em projeto
    const gViz = geo('viz_pos', 'viz_nor', 'viz_idx');
    const cv = camadasDeProjeto({ faces: gViz, arestas: linhas(pos('arestas_viz')), pontos: nuvemDePontos(pos('pontos_viz'), 5) }, PRED.Uviz,
      { escala: AJUSTE.predio.escala, semente: 5, chanceGuia: 0.3 });
    cv.todos.forEach((o) => grupo.add(o));
  }
  PRED.grupo = grupo;
  PRED.cena.add(grupo);
  luzesDoPredio();
  PRED.yCalcada = yCalcada;
  PRED.pronto = true;
}
// cotas de projeto que aparecem com o cursor sobre o prédio (as medidas do próprio modelo)
const COTAS = [
  { a: [-20.6, 10.7, 0.6], b: [20.6, 10.7, 0.6], texto: '41,25 m' },
  { a: [21.6, 0, 0.6], b: [21.6, 10, 0.6], texto: '10,00 m' },
  { a: [-20.6, 0.03, 2.6], b: [-13.1, 0.03, 2.6], texto: '7,50 m' },
];
const NS = 'http://www.w3.org/2000/svg';
const svgCotas = document.getElementById('cotas');
const cotasEl = COTAS.map((c) => {
  const g = document.createElementNS(NS, 'g');
  const linha = document.createElementNS(NS, 'line'), t1 = document.createElementNS(NS, 'line'), t2 = document.createElementNS(NS, 'line');
  const txt = document.createElementNS(NS, 'text');
  txt.textContent = c.texto; txt.setAttribute('text-anchor', 'middle');
  g.append(linha, t1, t2, txt); svgCotas.append(g);
  return { c, linha, t1, t2, txt };
});
const _va = new THREE.Vector3(), _vb = new THREE.Vector3();
const xy = (el, x1, y1, x2, y2) => { el.setAttribute('x1', x1.toFixed(1)); el.setAttribute('y1', y1.toFixed(1)); el.setAttribute('x2', x2.toFixed(1)); el.setAttribute('y2', y2.toFixed(1)); };
function desenhaCotas(cam) {
  const W = TELA.w, H = TELA.h;
  for (const e of cotasEl) {
    _va.fromArray(e.c.a).project(cam); _vb.fromArray(e.c.b).project(cam);
    const ax = (_va.x * 0.5 + 0.5) * W, ay = (-_va.y * 0.5 + 0.5) * H, bx = (_vb.x * 0.5 + 0.5) * W, by = (-_vb.y * 0.5 + 0.5) * H;
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l * 7, ny = dx / l * 7;
    xy(e.linha, ax, ay, bx, by); xy(e.t1, ax - nx, ay - ny, ax + nx, ay + ny); xy(e.t2, bx - nx, by - ny, bx + nx, by + ny);
    e.txt.setAttribute('x', ((ax + bx) / 2 + nx * 2.2).toFixed(1)); e.txt.setAttribute('y', ((ay + by) / 2 + ny * 2.2 + 4).toFixed(1));
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// 6. Cena do símbolo (Como é trabalhar com a Valcore): a forma da direita se constrói sozinha (parece abstrata) e vira
//    latão; depois as outras duas surgem do zero e revelam o logo. Terreno em curvas de nível bem abaixo dele.
// ---------------------------------------------------------------------------------------------------------------------
const VARRE = { value: -10 };   // posição da faixa de luz que atravessa o logo no fim da seção 3 (-10 = desligada)
const SIMB = { cena: new THREE.Scene(), camera: new THREE.PerspectiveCamera(30, 1, 0.05, 400), alvo: new THREE.Vector3(), tEntrada: -1 };
SIMB.cena.background = new THREE.Color(AJUSTE.fundo);
SIMB.fundo = fundoGradiente(); SIMB.cena.add(SIMB.fundo);
SIMB.rastro = new Rastro({ caixa: [-1.45, -1.2, 1.45, 1.2], texels: [368, 304], raio: AJUSTE.energia.raioSimbolo });
SIMB.frenteZ = 0.172;                                // a face da frente da peça (meia profundidade + chanfro)
SIMB.terreno = criaTerreno({ tamanho: 90, segs: CELULAR ? 200 : 340, y: -3.4, curva: 10, mestra: 2, pontos: 1.6, longe: 0.06, frente: 1.2,
  relevo: /* glsl */`float relevo(vec2 p){
    float r = length(p);
    float mascara = smoothstep(3.0, 12.0, r);                     // plano embaixo do símbolo, morros em volta (nunca o atravessam)
    vec2 cm = p - vec2(0.0, 10.0);
    float morro = 3.4 * exp(-dot(cm, cm) * 0.02);
    float crista = 1.0 - abs(snoise(vec3(p * 0.11, 3.0)));
    return (morro + crista * crista * 2.6 + fbm(vec3(p * 0.22, 9.0)) * 0.9) * mascara;
  }` });
SIMB.cena.add(SIMB.terreno);
SIMB.poeira = criaPoeira({ n: 520, raio: 9, cx: 0, cz: -1.5, y0: -2.6, altura: 4.8, tamanho: 10, velocidade: 0.05 });
SIMB.cena.add(SIMB.poeira);
SIMB.sol = new THREE.DirectionalLight('#FFE6C8', 0.9); SIMB.sol.position.set(-3, 5, 4); SIMB.cena.add(SIMB.sol);

// latão escovado: a textura do escovado é gerada aqui (riscos finos horizontais + granulado), sem arquivo
function texturaEscovada() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = 'rgb(150,150,150)'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 4200; i++) {
    const y = Math.random() * 1024, v = 110 + Math.random() * 90;
    g.strokeStyle = `rgba(${v},${v},${v},${(0.08 + Math.random() * 0.3).toFixed(3)})`;
    g.lineWidth = 0.4 + Math.random() * 1.2;
    const x0 = Math.random() * 1200 - 200;
    g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + 120 + Math.random() * 700, y + (Math.random() - 0.5) * 1.5); g.stroke();
  }
  const img = g.getImageData(0, 0, 1024, 1024), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.4, 1.4); t.anisotropy = 8;
  return t;
}
// estúdio fotográfico: caixa azul-escura com softboxes (é o reflexo que dá o metal); uma faixa por cima mantém o latão
// dourado quando a câmera sobe
function estudio(pm) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(24, 14, 24), new THREE.MeshBasicMaterial({ color: '#0B171D', side: THREE.BackSide })));
  const painel = (w, h, cor, k, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  painel(16, 3.2, '#FFF2DE', 6, [0, 6.5, 3]);
  painel(3.5, 10, '#FFE2BC', 4, [-9, 1.5, 5]);
  painel(2.2, 9, '#B9D4E0', 2.6, [9, 0.5, -3]);
  painel(18, 5, '#E9D2AE', 1.4, [0, -3, 10]);
  painel(2.5, 2.5, '#FFFFFF', 3.5, [6, 4, 7]);
  painel(12, 6, '#FFEBD2', 2.2, [0, 6.8, -7]);      // por cima e atrás: o reflexo da face quando o logo inclina para a câmera
  // réguas de luz (como em foto de produto): desenham linhas nítidas que correm pelas faces e pelos chanfros quando o
  // logo gira
  painel(0.55, 13, '#FFF5E6', 9, [-6.5, 1.5, 7.5]);
  painel(0.4, 12, '#FFF0DA', 7, [8, 1.5, 4.5]);
  painel(13, 0.45, '#FFF3E2', 6, [0, 5.2, 8]);
  return pm.fromScene(s, 0.02).texture;
}
// coordenadas do símbolo no desenho do logo (SVG) para o 3D
const X = (x) => (x - 1078) / 1000;
const Y = (y) => -(y - 855.5) / 1000;
function formaPoligono(pts) {
  const s = new THREE.Shape();
  s.moveTo(X(pts[0][0]), Y(pts[0][1]));
  for (let i = 1; i < pts.length; i++) s.lineTo(X(pts[i][0]), Y(pts[i][1]));
  s.closePath();
  return s;
}
// pontos do símbolo de onde saem as guias de cada pilar (coordenadas locais da peça, na face da frente)
const ANCORAS = [[X(1290), Y(60), 0.172], [X(1800), Y(600), 0.172], [X(400), Y(700), 0.172]];
function montaSimbolo() {
  const escovado = texturaEscovada();
  const hasteC = new THREE.Shape();   // a forma da direita (com a curva): aparece sozinha primeiro
  hasteC.moveTo(X(1257), Y(4)); hasteC.lineTo(X(2148), Y(4)); hasteC.lineTo(X(1270), Y(1707)); hasteC.lineTo(X(887), Y(1707));
  hasteC.lineTo(X(1453), Y(614)); hasteC.bezierCurveTo(X(1530), Y(460), X(1400), Y(215), X(1257), Y(183)); hasteC.closePath();
  const formas = [
    { shape: hasteC, centro: [X(1080), Y(1700)], semente: 7 },
    { shape: formaPoligono([[5, 6], [387, 6], [983, 1156], [792, 1524]]), centro: [X(792), Y(1524)], semente: 13 },
    { shape: formaPoligono([[577, 6], [960, 6], [1268, 602], [1078, 970]]), centro: [X(1078), Y(970)], semente: 29 },
  ];
  SIMB.grupo = new THREE.Group();
  SIMB.cena.add(SIMB.grupo);
  SIMB.formas = []; SIMB.reais = [];
  for (const f of formas) {
    const g = new THREE.ExtrudeGeometry(f.shape, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.016, bevelSegments: 5, curveSegments: 40 });
    g.translate(0, 0, -0.15); g.computeVertexNormals();
    const U = uniformes({ rastro: SIMB.rastro, malha: 0.06, desdobra: [AJUSTE.energia.desdobra, SIMB.frenteZ], escala: 1, centro: new THREE.Vector3(f.centro[0], f.centro[1], 0),
      freq: AJUSTE.simbolo.freq, ruido: AJUSTE.simbolo.ruido, corte: 22, grade: 30, noReal: 0.1, faces: 1, tamanho: 7 });
    // verniz fino por cima do latão escovado: um segundo reflexo, nítido, sobre o brilho difuso do escovado (o que
    // faz uma placa de metal parecer acabada e cara)
    const mat = new THREE.MeshPhysicalMaterial({ color: AJUSTE.latao, metalness: 1, roughness: 0.36, roughnessMap: escovado,
      bumpMap: escovado, bumpScale: 0.14, anisotropy: 0.6, clearcoat: 0.45, clearcoatRoughness: 0.12 });
    // face escovada; laterais acetinadas com riscos finos no sentido da profundidade (como chapa cortada e lixada),
    // sem as manchas do jateado; chanfro polido
    injetaReal(mat, U, { chave: 'latao', relevoEnergia: true, especularAA: true, polido: '0.1', relevoFator: 'mix(0.1, 1.0, face)',
      uniforms: { uVarre: VARRE, uFaixaLuz: { value: AJUSTE.simbolo.faixaLuz } },
      cabecalho: 'uniform float uVarre, uFaixaLuz;',
      emissivo: `{ float wv = dot(vL.xy, vec2(0.8, 0.6)) + vL.z * 0.3;
        float faixaLuz = exp(-pow((wv - uVarre) / 0.085, 2.0)) * smoothstep(0.45, 0.9, abs(nL.z));
        totalEmissiveRadiance += vec3(1.0, 0.86, 0.62) * faixaLuz * uFaixaLuz; }`,
      antes: `vec3 nL = normalize(vLN); float face = smoothstep(0.92, 0.99, abs(nL.z)); float lateral = 1.0 - smoothstep(0.03, 0.25, abs(nL.z));
        float tc = abs(nL.x) > abs(nL.y) ? vL.y : vL.x;
        float riscos = ruidoT(vec3(tc * 55.0, vL.z * 1.2, 2.3)) * 0.5 + ruidoT(vec3(tc * 170.0, vL.z * 0.6, 5.1)) * 0.25;`,
      cor: 'diffuseColor.rgb *= mix(0.9 + riscos * 0.04, 1.0, face) * (0.985 + 0.03 * ruidoT(vL * 2.0));',
      rugosidade: 'roughnessFactor = mix(mix(0.1, 0.27 + riscos * 0.07, lateral), roughnessFactor, face);' });
    const real = new THREE.Mesh(g, mat);
    const cam = camadasDeProjeto({ faces: g, arestas: new THREE.EdgesGeometry(g, 18), pontos: pontosDaSuperficie(g, 900, f.semente) }, U, { escala: 1, semente: f.semente });
    SIMB.grupo.add(real, ...cam.todos);
    SIMB.reais.push(real);
    SIMB.formas.push({ U, todos: [real, ...cam.todos] });
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// 7. Títulos em tinta dourada: o texto real fica no DOM (busca e leitores de tela); o WebGL desenha o mesmo texto, na
//    mesma posição, revelado pela frente dourada da versão 1 (a que o João aprovou): diagonal, com borda orgânica;
//    na frente, as letras ficam em brasa e acendem o brilho da cena; atrás dela, ficam creme. Em duas camadas:
//      - a brasa entra na imagem da cena antes do brilho, então ela brilha de verdade (como na versão 1);
//      - a letra é desenhada por último, na resolução da tela, com a mesma conversão de cor da cena: nítida como o
//        texto da página (na versão 1 ela saía na resolução do 3D, por isso o título da abertura ficava ruim).
//    A névoa dourada em volta da frente usa um desfoque de verdade, feito uma vez quando o texto é desenhado.
// ---------------------------------------------------------------------------------------------------------------------
const OVERLAY = { cena: new THREE.Scene(), brasa: new THREE.Scene(), camera: new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10), textos: [], temBrasa: false };
// a conversão de cor da saída (ACES, o mesmo da versão aprovada do latão, e a conversão para a tela); a saída da imagem
// e os títulos usam exatamente a mesma
const GLSL_SAIDA = /* glsl */`
vec3 rrt(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c){
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  return clamp(O * rrt(I * (c / 0.6)), 0.0, 1.0);
}
vec3 tela(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
`;
// a frente que revela o título (a mesma conta da versão 1): diagonal da esquerda para a direita, borda de ruído lento
const GLSL_FRENTE_TEXTO = /* glsl */`
uniform sampler2D tLetra, tNevoa; uniform float uP, uAsp; varying vec2 vUv;
float letraA, nevoaA, dentro, aro, nevoa;
void frente(){
  letraA = texture2D(tLetra, vUv).a; nevoaA = texture2D(tNevoa, vUv).a;
  vec2 q = vUv * vec2(uAsp, 1.0);
  float f = vUv.x * 0.78 + (1.0 - vUv.y) * 0.22 + fbmT(vec3(q * 2.2, uTempo * 0.05)) * 0.2;
  float d = mix(-0.3, 1.25, uP) - f;
  dentro = smoothstep(-0.004, 0.004, d);
  aro = exp(-(d * d) / 0.000256);                                 // o fio de brasa sobre as letras
  nevoa = exp(-(d * d) / 0.0049) * (1.0 - smoothstep(0.985, 1.0, uP));   // a névoa dourada em volta, só perto da frente (zera no fim)
}
`;
const VERT_TEXTO = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// desfoque gaussiano (aproximado por três passadas de média em caixa, na horizontal e na vertical): a névoa fica lisa,
// sem os blocos de reduzir e ampliar a imagem
function caixa(A, T, w, h, r) {
  const inv = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    const o = y * w; let acc = 0;
    for (let x = -r; x <= r; x++) acc += A[o + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) { T[o + x] = acc * inv; acc += A[o + Math.min(w - 1, x + r + 1)] - A[o + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += T[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) { A[y * w + x] = acc * inv; acc += T[Math.min(h - 1, y + r + 1) * w + x] - T[Math.max(0, y - r) * w + x]; }
  }
}
function desfoca(A, w, h, sigma) {
  const n = 3, ideal = Math.sqrt(12 * sigma * sigma / n + 1);
  let wl = Math.floor(ideal); if (wl % 2 === 0) wl--;
  const wu = wl + 2, m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4));
  const T = new Float32Array(A.length);
  for (let i = 0; i < n; i++) { const r = ((i < m ? wl : wu) - 1) / 2; if (r >= 1) caixa(A, T, w, h, r); }
}
class TextoOuro {
  constructor(el) {
    this.el = el; this.modo = el.dataset.ouro; this.p = 0;
    this.atraso = el.dataset.atraso ? +el.dataset.atraso : 0.9;           // abertura: segundos até a frente começar
    this.letra = document.createElement('canvas'); this.nevoa = document.createElement('canvas');
    this.texL = new THREE.CanvasTexture(this.letra); this.texN = new THREE.CanvasTexture(this.nevoa);
    for (const t of [this.texL, this.texN]) { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; }
    const U = { tLetra: { value: this.texL }, tNevoa: { value: this.texN }, uP: { value: 0 }, uAsp: { value: 1 }, uTempo: TEMPO, tRuido: { value: RUIDO },
      uOuro: { value: AJUSTE.ouro }, uCreme: { value: AJUSTE.creme }, uBrasa: { value: AJUSTE.titulos.brasa }, uNevoa: { value: AJUSTE.titulos.nevoa },
      uGanho: { value: AJUSTE.titulos.brilho }, uExpo: SAIDA.uniforms.uExpo, uOpac: this.modo === 'conducao' ? OPAC_COND : { value: 1 } };
    this.U = U;
    // a letra (por último, direto na tela): cor da cena convertida como a saída; a névoa soma luz em volta
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: U, vertexShader: VERT_TEXTO,
      fragmentShader: GLSL_BASE + GLSL_SAIDA + GLSL_FRENTE_TEXTO + /* glsl */`uniform vec3 uOuro, uCreme; uniform float uBrasa, uNevoa, uExpo, uOpac;
        void main(){
          frente();
          vec3 letra = uCreme * dentro + uOuro * aro * uBrasa;          // creme atrás da frente, brasa em cima dela
          float cobre = letraA * max(dentro, aro);
          float m = nevoa * nevoaA;
          vec3 c = tela(aces(letra * uExpo)) * cobre + tela(aces(uOuro * uNevoa * m * uExpo)) * m * 0.6 * (1.0 - cobre);
          gl_FragColor = vec4(c, cobre + m * 0.3 * (1.0 - cobre)) * uOpac;
        }` }));
    // a brasa (antes do brilho, na imagem da cena): só o que está em cima da frente, bem acima do branco
    this.quadBrasa = new THREE.Mesh(this.quad.geometry, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.AdditiveBlending, uniforms: U, vertexShader: VERT_TEXTO,
      fragmentShader: GLSL_BASE + GLSL_FRENTE_TEXTO + /* glsl */`uniform vec3 uOuro; uniform float uBrasa, uGanho, uOpac;
        void main(){ frente(); gl_FragColor = vec4(uOuro * aro * uBrasa * letraA * uGanho * uOpac, 1.0); }` }));
    for (const q of [this.quad, this.quadBrasa]) { q.frustumCulled = false; q.visible = false; }
    OVERLAY.cena.add(this.quad); OVERLAY.brasa.add(this.quadBrasa);
    this.desenha();
  }
  // desenha as palavras exatamente onde o navegador as colocou (mesma quebra de linha do DOM): a letra na resolução da
  // tela e a névoa em 1/4 dela, já desfocada
  desenha() {
    const el = this.el, cs = getComputedStyle(el);
    const prev = el.style.transform; el.style.transform = 'none';
    const r = el.getBoundingClientRect();
    const fs = parseFloat(cs.fontSize);
    const dpr = this.dpr = renderer.getPixelRatio();
    this.pad = Math.round(fs * 0.7);
    const palavras = [];
    const andar = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const maiusc = cs.textTransform === 'uppercase';
    let no;
    while ((no = andar.nextNode())) {
      const txt = no.textContent, re = /\S+/g; let m;
      while ((m = re.exec(txt))) {
        const rg = document.createRange(); rg.setStart(no, m.index); rg.setEnd(no, m.index + m[0].length);
        const rr = rg.getClientRects()[0];
        if (rr) palavras.push({ t: maiusc ? m[0].toUpperCase() : m[0], x: rr.left - r.left, y: rr.top - r.top, d: rr.right - r.left, b: rr.bottom - r.top });
      }
    }
    el.style.transform = prev;
    // a área desenhada vai até a palavra mais comprida, mesmo que ela passe da caixa do título
    const largura = Math.max(r.width, ...palavras.map((p) => p.d)), altura = Math.max(r.height, ...palavras.map((p) => p.b));
    const W = this.W = Math.ceil((largura + this.pad * 2) * dpr), H = this.H = Math.ceil((altura + this.pad * 2) * dpr);
    const pinta = (c, w, h, escala) => {
      c.width = w; c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.setTransform(escala, 0, 0, escala, 0, 0);
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic';
      const asc = ctx.measureText('H').fontBoundingBoxAscent || fs * 0.8;
      for (const p of palavras) ctx.fillText(p.t, this.pad + p.x, this.pad + p.y + asc);
      return ctx;
    };
    pinta(this.letra, W, H, dpr);
    const k = 4, w = Math.max(1, Math.ceil(W / k)), h = Math.max(1, Math.ceil(H / k));
    const ctx = pinta(this.nevoa, w, h, dpr / k);
    const img = ctx.getImageData(0, 0, w, h), d = img.data, A = new Float32Array(w * h);
    for (let i = 0; i < A.length; i++) A[i] = d[i * 4 + 3];
    desfoca(A, w, h, fs * AJUSTE.titulos.desfoque * dpr / k);
    for (let i = 0; i < A.length; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = Math.min(255, A[i] * 1.6); }
    ctx.putImageData(img, 0, 0);
    this.texL.needsUpdate = true; this.texN.needsUpdate = true;
    this.U.uAsp.value = W / H;
  }
  atualiza() {
    // revelado por inteiro: o título passa a ser o texto do próprio DOM, na mesma cor (ele rola junto com a página, sem
    // depender do desenho do 3D acompanhar a rolagem; no celular isso evitava o texto "travado")
    // A troca só acontece com o título parado na tela. Em movimento, o desenho do 3D pode chegar um quadro depois da
    // página (quando a cena pesa); trocar nessa hora mostrava esse atraso como um pulo do texto ("quebra").
    const r = this.el.getBoundingClientRect();
    const mexeu = this.rAnt ? Math.abs(r.top - this.rAnt[0]) + Math.abs(r.left - this.rAnt[1]) : 0;
    this.rAnt = [r.top, r.left];
    this.parado = mexeu < 0.5 ? (this.parado || 0) + 1 : 0;
    const quer = this.p >= 0.999;
    // (voltando a rolagem para cima com o título já bem para trás da frente, a volta para o 3D não espera)
    if (quer !== !!this.pronto && (this.parado >= 2 || (!quer && this.p < 0.97) || (!this.quad.visible && !this.pronto))) {
      this.pronto = quer; this.el.classList.toggle('revelado', quer);
    }
    if (this.pronto) { this.quad.visible = this.quadBrasa.visible = false; return; }
    const visivel = r.bottom > -200 && r.top < TELA.h + 200;
    this.quad.visible = visivel && this.p > 0.001;
    this.quadBrasa.visible = this.quad.visible && this.p < 0.999;          // a brasa só existe enquanto a frente passa
    if (!this.quad.visible) return;
    const d = this.dpr, w = this.W / d, h = this.H / d;
    const x0 = Math.round((r.left - this.pad) * d) / d, y0 = Math.round((r.top - this.pad) * d) / d;   // alinhado ao pixel do aparelho
    for (const q of [this.quad, this.quadBrasa]) { q.scale.set(w, h, 1); q.position.set(x0 + w / 2, TELA.h - (y0 + h / 2), 0); }
    this.U.uP.value = this.p;
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// O nome VALCORE grande da abertura (versões de teste C e D). É a mesma tinta dourada dos títulos, com uma camada a
// mais por baixo: o PROJETO do nome, o contorno fino das letras e as linhas de construção (topo, meio e base das letras,
// de uma ponta a outra da tela, e as marcas de onde cada letra começa e termina), no mesmo traço frio do projeto do
// prédio. Três andamentos, cada um com a sua frente:
//   desenho: o projeto se desenha da esquerda para a direita, com uma ponta fria acesa;
//   p:       a brasa revela o nome real (creme), com a névoa dourada em volta (a entrada do propósito);
//   some:    uma segunda frente, na mesma direção, consome as letras com a mesma brasa e leva o nome embora.
// Revelado e parado, o nome vira o próprio SVG da página, na mesma cor (como os títulos).
// ---------------------------------------------------------------------------------------------------------------------
const GLSL_LOGO = /* glsl */`
uniform sampler2D tLetra, tNevoa, tContorno; uniform float uP, uSome, uDesenho, uAspL, uAro; uniform vec4 uCaixa; varying vec2 vUv;
float letraA, nevoaA, sol, brA, nev, proj, ponta; vec2 luG;
void logo(){
  letraA = texture2D(tLetra, vUv).a; nevoaA = texture2D(tNevoa, vUv).a;
  vec4 ct = texture2D(tContorno, vUv);
  float contL = ct.r * ct.a, contC = ct.g * ct.a;                      // contorno das letras e linhas de construção
  vec2 lu = (vUv - uCaixa.xy) / (uCaixa.zw - uCaixa.xy);              // 0 a 1 dentro do nome (fora dele, só as linhas)
  luG = lu;
  vec2 q = lu * vec2(uAspL, 1.0);
  // a frente que revela: diagonal como a dos títulos (o topo da letra antes da base), borda de ruído lento
  float f = lu.x * 0.88 + (1.0 - lu.y) * 0.12 + fbmT(vec3(q * 0.9, uTempo * 0.05)) * 0.07;
  float d = mix(-0.25, 1.2, uP) - f;
  float dentro = smoothstep(-0.002, 0.002, d);
  float aro = exp(-(d * d) / uAro);
  // a frente que consome: mesma direção, outro ruído
  float f2 = lu.x * 0.88 + (1.0 - lu.y) * 0.12 + fbmT(vec3(q * 0.9 + 7.3, uTempo * 0.05)) * 0.07;
  float e = mix(-0.25, 1.2, uSome) - f2, temSome = step(0.0005, uSome);
  float cons = smoothstep(-0.002, 0.002, e) * temSome;
  float aroE = exp(-(e * e) / uAro) * temSome;
  sol = dentro * (1.0 - cons);
  brA = aro * (1.0 - cons) + aroE * dentro;
  nev = exp(-(d * d) / (uAro * 30.0)) * (1.0 - cons) * (1.0 - smoothstep(0.9, 1.0, uP)) + exp(-(e * e) / (uAro * 30.0)) * dentro * temSome;
  // o projeto: desenhado por uma frente mais reta, com a ponta fria acesa; sai onde o real chega (e com o nome consumido)
  float g = mix(-0.2, 1.15, uDesenho) - (lu.x * 0.94 + (1.0 - lu.y) * 0.06);
  float feito = smoothstep(-0.0015, 0.0015, g);
  float acende = step(0.001, uDesenho) * (1.0 - step(0.999, uDesenho));
  proj = (contL * 0.75 + contC * 0.3) * feito * (1.0 - dentro) * (1.0 - cons);
  ponta = exp(-(g * g) / 0.00012) * acende * (contL + contC * 0.7) * (1.0 - dentro);
}
`;
class LogoOuro {
  constructor(el) {
    this.el = el; this.modo = 'logo'; this.tipo = el.dataset.modo || 'some';
    this.p = 0; this.some = 0; this.desenho = 0; this.sobe = 0;
    this.svg = el.querySelector('svg');
    const vb = this.svg.viewBox.baseVal; this.vb = [vb.width, vb.height];
    this.pathsEl = [...this.svg.querySelectorAll('path')];
    this.caminhos = this.pathsEl.map((p) => new Path2D(p.getAttribute('d')));
    this.letra = document.createElement('canvas'); this.nevoa = document.createElement('canvas'); this.contorno = document.createElement('canvas');
    this.texL = new THREE.CanvasTexture(this.letra); this.texN = new THREE.CanvasTexture(this.nevoa); this.texC = new THREE.CanvasTexture(this.contorno);
    for (const t of [this.texL, this.texN, this.texC]) { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; }
    const U = this.U = { tLetra: { value: this.texL }, tNevoa: { value: this.texN }, tContorno: { value: this.texC }, uP: { value: 0 }, uSome: { value: 0 },
      uDesenho: { value: 0 }, uAspL: { value: 7 }, uAro: { value: AJUSTE.logo.aro }, uCaixa: { value: new THREE.Vector4(0, 0, 1, 1) },
      uTempo: TEMPO, tRuido: { value: RUIDO }, uOuro: { value: AJUSTE.ouro }, uCreme: { value: AJUSTE.creme }, uTraco: { value: AJUSTE.traco },
      uBrasa: { value: AJUSTE.logo.brasa }, uNevoa: { value: AJUSTE.logo.nevoa }, uGanho: { value: AJUSTE.logo.brilho },
      uProj: { value: AJUSTE.logo.projeto }, uExpo: SAIDA.uniforms.uExpo, uOpac: { value: 1 },
      uLuz: { value: el.dataset.luz ? 1 : 0 }, uLuzX: { value: 0.5 }, uFundoC: { value: new THREE.Color(AJUSTE.fundo) },
      uCorA: { value: new THREE.Color((AJUSTE.corLogo[el.dataset.luz] || AJUSTE.corLogo.creme)[0]) },
      uCorB: { value: new THREE.Color((AJUSTE.corLogo[el.dataset.luz] || AJUSTE.corLogo.creme)[1]) },
      uGanhoLuz: { value: (AJUSTE.corLogo[el.dataset.luz] || AJUSTE.corLogo.creme)[2] } };
    this.luz = !!el.dataset.luz;           // versão E: o nome com luz fica sempre no 3D (o SVG da página é de cor chapada)
    // a imagem final (por último, direto na tela): o real, a brasa, a névoa e o projeto
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: U, vertexShader: VERT_TEXTO,
      fragmentShader: GLSL_BASE + GLSL_SAIDA + GLSL_LOGO + /* glsl */`uniform vec3 uOuro, uCreme, uTraco, uFundoC, uCorA, uCorB; uniform float uBrasa, uNevoa, uExpo, uOpac, uProj, uLuz, uLuzX, uGanhoLuz;
        void main(){
          logo();
          // versão E: o nome plano, mas com luz: degradê de cima para baixo, uma faixa clara que segue o cursor e a base
          // se misturando ao fundo (só a cor muda; a forma e o lugar ficam parados)
          vec3 creme = uCreme;
          if (uLuz > 0.5) {
            float y = clamp(luG.y, 0.0, 1.0);
            float banda = exp(-pow((luG.x - uLuzX) / 0.2, 2.0));
            // degradê entre a cor de cima e a de baixo (cores da marca); a luz do cursor clareia o trecho por onde passa
            creme = mix(uCorB, uCorA, smoothstep(0.0, 1.0, y)) * (0.72 + uGanhoLuz * banda) + uCreme * banda * 0.06 * y;
            creme = mix(creme, uFundoC, 0.25 * (1.0 - y) * (1.0 - y));
          }
          vec3 letra = creme * sol + uOuro * brA * uBrasa;
          float cobre = letraA * clamp(max(sol, brA), 0.0, 1.0);
          float m = nev * nevoaA;
          float pr = clamp(proj * uProj + ponta * 1.6, 0.0, 1.0);
          vec3 cL = tela(aces(letra * uExpo));
          vec3 cN = tela(aces(uOuro * uNevoa * m * uExpo)) * m * 0.6;
          vec3 cP = tela(aces(uTraco * (0.9 + ponta * 2.5) * uExpo)) * pr;
          vec3 c = cL * cobre + (cN + cP) * (1.0 - cobre);
          float a = cobre + clamp(m * 0.3 + pr, 0.0, 1.0) * (1.0 - cobre);
          gl_FragColor = vec4(c, a) * uOpac;
        }` }));
    // a brasa e a ponta do desenho (antes do brilho, na imagem da cena)
    this.quadBrasa = new THREE.Mesh(this.quad.geometry, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.AdditiveBlending, uniforms: U, vertexShader: VERT_TEXTO,
      fragmentShader: GLSL_BASE + GLSL_LOGO + /* glsl */`uniform vec3 uOuro, uTraco; uniform float uBrasa, uGanho, uOpac;
        void main(){ logo(); gl_FragColor = vec4((uOuro * brA * uBrasa * letraA + uTraco * ponta * 0.9) * uGanho * uOpac, 1.0); }` }));
    for (const q of [this.quad, this.quadBrasa]) { q.frustumCulled = false; q.visible = false; }
    OVERLAY.cena.add(this.quad); OVERLAY.brasa.add(this.quadBrasa);
    this.desenha();
  }
  // desenha o nome a partir do próprio SVG (os mesmos caminhos, no lugar exato em que a página o mostra): as letras na
  // resolução da tela, a névoa em 1/4 dela e o projeto (contorno vermelho e construção verde, separados por canal)
  desenha() {
    const el = this.el, prev = el.style.transform; el.style.transform = 'none';
    const r = el.getBoundingClientRect();
    el.style.transform = prev;
    const dpr = this.dpr = renderer.getPixelRatio();
    const k = r.width / this.vb[0], bw = r.width, bh = this.vb[1] * k;
    const padY = this.padY = Math.round(bh * 0.42);
    const Wq = this.Wq = TELA.w, Hq = this.Hq = Math.ceil(bh + padY * 2), bx = this.bx = r.left;
    const W = Math.ceil(Wq * dpr), H = Math.ceil(Hq * dpr);
    const prepara = (c, w, h) => { c.width = w; c.height = h; const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.clearRect(0, 0, w, h); return ctx; };
    // as letras
    let ctx = prepara(this.letra, W, H);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, bx * dpr, padY * dpr); ctx.fillStyle = '#fff';
    for (const c of this.caminhos) ctx.fill(c);
    // a névoa
    const q = 4, w4 = Math.max(1, Math.ceil(W / q)), h4 = Math.max(1, Math.ceil(H / q));
    ctx = prepara(this.nevoa, w4, h4);
    ctx.setTransform(dpr * k / q, 0, 0, dpr * k / q, bx * dpr / q, padY * dpr / q); ctx.fillStyle = '#fff';
    for (const c of this.caminhos) ctx.fill(c);
    const img = ctx.getImageData(0, 0, w4, h4), d = img.data, A = new Float32Array(w4 * h4);
    for (let i = 0; i < A.length; i++) A[i] = d[i * 4 + 3];
    desfoca(A, w4, h4, bh * AJUSTE.logo.desfoque * dpr / q);
    for (let i = 0; i < A.length; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = Math.min(255, A[i] * 1.5); }
    ctx.putImageData(img, 0, 0);
    // o projeto
    ctx = prepara(this.contorno, W, H);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const y = (v) => padY + v * k, xs = (v) => bx + v * k;
    // linhas de construção (canal verde): topo, meio e base das letras, de uma ponta a outra da tela, tracejadas
    ctx.strokeStyle = 'rgb(0,255,0)'; ctx.lineWidth = 1;
    ctx.setLineDash([7, 5]);
    for (const v of [1.355, 28.49, 55.62]) { ctx.beginPath(); ctx.moveTo(0, Math.round(y(v)) + 0.5); ctx.lineTo(Wq, Math.round(y(v)) + 0.5); ctx.stroke(); }
    ctx.setLineDash([]);
    // as verticais nas pontas do nome e as marcas de onde cada letra começa e termina (como cotas)
    for (const v of [0, this.vb[0]]) { ctx.beginPath(); ctx.moveTo(Math.round(xs(v)) + 0.5, padY * 0.25); ctx.lineTo(Math.round(xs(v)) + 0.5, Hq - padY * 0.25); ctx.stroke(); }
    for (const p of this.pathsEl) {
      let b; try { b = p.getBBox(); } catch (e) { continue; }
      if (b.width < 20) continue;                                       // o ® e o traço do E não ganham marca
      for (const v of [b.x, b.x + b.width]) { ctx.beginPath(); ctx.moveTo(Math.round(xs(v)) + 0.5, y(55.62) + 4); ctx.lineTo(Math.round(xs(v)) + 0.5, y(55.62) + 4 + padY * 0.32); ctx.stroke(); }
    }
    // contorno das letras (canal vermelho)
    ctx.setTransform(dpr * k, 0, 0, dpr * k, bx * dpr, padY * dpr);
    ctx.strokeStyle = 'rgb(255,0,0)'; ctx.lineWidth = 1.15 / k; ctx.lineJoin = 'round';
    for (const c of this.caminhos) ctx.stroke(c);
    this.texL.needsUpdate = this.texN.needsUpdate = this.texC.needsUpdate = true;
    this.U.uCaixa.value.set(bx / Wq, 1 - (padY + bh) / Hq, (bx + bw) / Wq, 1 - padY / Hq);
    this.U.uAspL.value = bw / bh;
  }
  // os andamentos (a cada quadro, antes de ler as posições)
  anima(t) {
    const L = AJUSTE.logo, ti = tCarga < 0 ? -1 : t - tCarga, rol = scrollY / innerHeight;
    const em = (a, b) => (ti < 0 ? 0 : suave(clamp01((ti - a) / (b - a))));
    if (this.tipo === 'pronto') {
      this.desenho = 1; this.p = 1;
      this.some = ti < 0 ? 0 : suave(prog(rol, L.pronto.consome[0], L.pronto.consome[1]));
    } else if (this.tipo === 'aparece') {
      const A = L.aparece, r = suave(prog(rol, A.rolagem[0], A.rolagem[1]));
      this.desenho = em(A.desenho[0], A.desenho[1]);
      const acende = A.acende * em(A.desenho[1] - 0.5, A.desenho[1] + 0.9);
      this.p = acende * (1 - r) + r;
      this.some = 0;
    } else {
      const S = L.some;
      this.desenho = em(S.desenho[0], S.desenho[1]);
      this.p = em(S.revela[0], S.revela[1]);
      this.some = ti < 0 ? 0 : suave(prog(rol, S.consome[0], S.consome[1]));
    }
    this.U.uLuzX.value = 0.5 + mouseSuave.x * 1.3 + Math.sin(t * 0.17) * 0.12;   // a luz segue o cursor devagar
    this.sobe = this.tipo === 'pronto' ? 0 : 1 - em(0, this.tipo === 'aparece' ? 3.2 : 3.0);
  }
  // escrita na página (no começo do quadro): o nome sobe um pouco ao entrar; em D fica para trás da página ao rolar
  move() {
    const par = this.tipo === 'some' && !CELULAR ? AJUSTE.logo.some.paralaxe * Math.min(scrollY, innerHeight) : 0;
    const yv = this.sobe * AJUSTE.logo.sobe * innerHeight + par;
    const s = `translate3d(0, ${yv.toFixed(2)}px, 0)`;
    if (s !== this.ultimoT) { this.el.style.transform = s; this.ultimoT = s; }
  }
  atualiza() {
    const r = this.el.getBoundingClientRect();
    const mexeu = this.rAnt ? Math.abs(r.top - this.rAnt[0]) + Math.abs(r.left - this.rAnt[1]) : 0;
    this.rAnt = [r.top, r.left];
    this.parado = mexeu < 0.5 ? (this.parado || 0) + 1 : 0;
    const quer = !this.luz && this.p >= 0.999 && this.some <= 0.0005 && this.desenho >= 0.999;
    if (quer !== !!this.pronto && (this.parado >= 2 || !quer || (!this.quad.visible && !this.pronto))) {
      this.pronto = quer; this.el.classList.toggle('revelado', quer);
    }
    if (this.pronto) { this.quad.visible = this.quadBrasa.visible = false; return; }
    const visivel = r.bottom + this.padY > 0 && r.top - this.padY < TELA.h;
    this.quad.visible = visivel && (this.desenho > 0.001 || this.p > 0.001);
    this.quadBrasa.visible = this.quad.visible;
    if (!this.quad.visible) return;
    const d = this.dpr, y0 = Math.round((r.top - this.padY) * d) / d;
    for (const q of [this.quad, this.quadBrasa]) { q.scale.set(this.Wq, this.Hq, 1); q.position.set(this.Wq / 2, TELA.h - (y0 + this.Hq / 2), 0); }
    this.U.uP.value = this.p; this.U.uSome.value = this.some; this.U.uDesenho.value = this.desenho;
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Versão de teste E: o nome VALCORE como objeto da própria cena (e não um texto por cima dela). As letras do logo
// tipográfico ganham espessura e um chanfro fino, ficam de pé no céu atrás do prédio, viradas para a câmera, e
// recebem luz: de cima (degradê que escurece para a base), uma faixa clara que acompanha o cursor devagar e o brilho
// nas quinas. A base das letras se mistura à névoa da distância. Como está na cena, ele tem paralaxe com o prédio, entra
// no brilho e no grão da imagem, e o prédio passa na frente dele. A entrada e a saída são as da versão D: o projeto
// (as arestas) se desenha, a brasa revela o real e, na rolagem, outra frente consome o nome.
// ---------------------------------------------------------------------------------------------------------------------
// lê um caminho de SVG (comandos absolutos M, L, H, V, C, Z) para uma forma do three.js (com o y para cima)
function caminhoSVG(d) {
  const sp = new THREE.ShapePath();
  const t = d.match(/[MLHVCZmlhvcz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
  let i = 0, cmd = '', x = 0, y = 0;
  const n = () => parseFloat(t[i++]);
  while (i < t.length) {
    if (/^[a-zA-Z]$/.test(t[i])) cmd = t[i++].toUpperCase();
    if (cmd === 'M') { x = n(); y = n(); sp.moveTo(x, -y); cmd = 'L'; }
    else if (cmd === 'L') { x = n(); y = n(); sp.lineTo(x, -y); }
    else if (cmd === 'H') { x = n(); sp.lineTo(x, -y); }
    else if (cmd === 'V') { y = n(); sp.lineTo(x, -y); }
    else if (cmd === 'C') { const a = n(), b = n(), c = n(), e = n(); x = n(); y = n(); sp.bezierCurveTo(a, -b, c, -e, x, -y); }
    else { if (cmd !== 'Z') i++; cmd = ''; }
  }
  return sp;
}
const GLSL_LOGO3D_FRENTES = /* glsl */`
uniform vec2 uMin, uTam; uniform float uP, uSome, uDesenho; varying vec3 vL;
float logoF(vec2 lu, float semente){
  vec2 q = lu * vec2(uTam.x / uTam.y, 1.0);
  return lu.x * 0.88 + (1.0 - lu.y) * 0.12 + fbmT(vec3(q * 0.9 + semente, uTempo * 0.05)) * 0.07;
}
`;
class LogoCena {
  constructor(el) {
    this.el = el; this.p = 0; this.some = 0; this.desenho = 0; this.posto = false;
    const A = AJUSTE.logo3d;
    const svg = el.querySelector('svg');
    // cada letra vira uma forma; o furo do O (e do ®) é o sentido que junta os contornos em menos formas
    // só as letras: o ® esculpido não acrescenta e, pequeno assim, vira um disco
    const formas = [...svg.querySelectorAll('#valcore path, g:first-of-type path')].filter((p, i, l) => l.indexOf(p) === i).flatMap((p) => { const sp = caminhoSVG(p.getAttribute('d'));
      const a = sp.toShapes(false), b = sp.toShapes(true); return a.length <= b.length ? a : b; });
    const geo = new THREE.ExtrudeGeometry(formas, { depth: A.espessura, bevelEnabled: true, bevelThickness: A.chanfro, bevelSize: A.chanfro * 0.6,
      bevelSegments: 2, curveSegments: 14 });
    const aresta = new THREE.EdgesGeometry(new THREE.ExtrudeGeometry(formas, { depth: A.espessura, bevelEnabled: false, curveSegments: 14 }), 35);
    geo.computeBoundingBox();
    const b = geo.boundingBox.clone(), c = new THREE.Vector3(); b.getCenter(c);     // cópia: o translate refaz a caixa da geometria
    geo.translate(-c.x, -c.y, -c.z); aresta.translate(-c.x, -c.y, -c.z);
    this.largura = b.max.x - b.min.x;
    const U = this.U = { uMin: { value: new THREE.Vector2(b.min.x - c.x, b.min.y - c.y) }, uTam: { value: new THREE.Vector2(b.max.x - b.min.x, b.max.y - b.min.y) },
      uP: { value: 0 }, uSome: { value: 0 }, uDesenho: { value: 0 }, uAro: { value: AJUSTE.logo.aro }, uBrasa: { value: A.brasa },
      uLuz: { value: 0.3 }, uNevoa: { value: A.nevoa }, uTempo: TEMPO, tRuido: { value: RUIDO },
      uOuro: { value: AJUSTE.ouro }, uCreme: { value: AJUSTE.creme }, uTraco: { value: AJUSTE.traco }, uFundo: { value: new THREE.Color(AJUSTE.fundo) },
      uLuzDir: { value: new THREE.Vector3(-0.35, 0.85, 0.4).normalize() } };
    // as letras
    this.malha = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
      vertexShader: /* glsl */`varying vec3 vL, vN, vNL, vW;
        void main(){ vL = position; vNL = normal; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: GLSL_BASE + GLSL_LOGO3D_FRENTES + /* glsl */`
        uniform float uAro, uBrasa, uLuz, uNevoa; uniform vec3 uOuro, uCreme, uFundo, uLuzDir; varying vec3 vN, vNL, vW;
        void main(){
          vec2 lu = (vL.xy - uMin) / uTam;
          float d = mix(-0.25, 1.2, uP) - logoF(lu, 0.0);
          if (d < 0.0) discard;                                            // ainda não chegou ao real
          float temSome = step(0.0005, uSome);
          float e = mix(-0.25, 1.2, uSome) - logoF(lu, 7.3);
          if (temSome > 0.5 && e > 0.0) discard;                           // já consumido
          float aro = exp(-(d * d) / uAro) + exp(-(e * e) / uAro) * temSome;
          vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
          vec3 V = normalize(cameraPosition - vW);
          float dif = max(dot(N, uLuzDir), 0.0);
          float face = smoothstep(0.75, 0.98, abs(vNL.z));                 // 1 na face, 0 na espessura e no chanfro
          // a face: degradê de cima para baixo (a luz vem do alto) e a luz direta
          vec3 cFace = uCreme * mix(0.34, 1.1, lu.y * lu.y * (3.0 - 2.0 * lu.y)) * (0.78 + 0.3 * dif);
          // a espessura: mais escura e fria, com o topo das letras aceso pela luz de cima
          vec3 cLado = uCreme * (0.1 + 0.75 * dif) * vec3(0.92, 0.96, 1.0);
          vec3 cor = mix(cLado, cFace, face);
          // a faixa de luz que passa pela face (acompanha o cursor devagar)
          float banda = exp(-pow((lu.x - uLuz) / 0.15, 2.0));
          cor += vec3(1.0, 0.94, 0.84) * banda * 0.45 * (0.35 + 0.65 * lu.y) * face;
          // as quinas e o chanfro pegam a luz
          float quina = pow(1.0 - abs(dot(N, V)), 3.0);
          cor += uCreme * quina * 0.45 * (1.0 - face * 0.6);
          // o calor que sobe das vitrines, de leve, na base
          cor += uOuro * 0.05 * (1.0 - lu.y) * face;
          // a névoa da distância: a base das letras se mistura ao fundo
          cor = mix(cor, uFundo, uNevoa * (0.06 + 0.62 * (1.0 - lu.y) * (1.0 - lu.y)));
          // a brasa nas frentes
          cor += uOuro * aro * uBrasa;
          gl_FragColor = vec4(cor, 1.0);
        }` }));
    // o projeto: as arestas das letras, em traço frio, que se desenham antes da brasa
    this.arestas = new THREE.LineSegments(aresta, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: GLSL_BASE + GLSL_LOGO3D_FRENTES + /* glsl */`uniform vec3 uTraco;
        void main(){
          vec2 lu = (vL.xy - uMin) / uTam;
          float g = mix(-0.2, 1.15, uDesenho) - (lu.x * 0.94 + (1.0 - lu.y) * 0.06);
          if (g < 0.0) discard;
          float real = step(0.0, mix(-0.25, 1.2, uP) - logoF(lu, 0.0));
          float ponta = exp(-(g * g) / 0.00012) * step(0.001, uDesenho) * (1.0 - step(0.999, uDesenho));
          float a = (0.5 + ponta * 3.0) * (1.0 - real);
          if (a < 0.003) discard;
          gl_FragColor = vec4(uTraco * a, 1.0);
        }` }));
    this.grupo = new THREE.Group();
    this.grupo.add(this.malha, this.arestas);
    this.grupo.visible = false;
    for (const o of [this.malha, this.arestas]) o.frustumCulled = false;
    PRED.cena.add(this.grupo);
  }
  // põe o nome na cena onde a caixa da página está (de uma margem à outra), num plano de pé atrás do prédio, virado
  // para a câmera. Fica parado no mundo: depois disso a câmera é que se move (e o nome tem paralaxe com o prédio)
  posiciona(cam) {
    cam.updateMatrixWorld();
    const r = this.el.getBoundingClientRect(), cy = r.top + r.height / 2;
    const fh = new THREE.Vector3(); cam.getWorldDirection(fh); fh.y = 0; fh.normalize();
    const dist = cam.position.distanceTo(PRED.alvo) * AJUSTE.logo3d.distancia;
    const P0 = cam.position.clone().addScaledVector(fh, dist);
    const raio = (sx) => new THREE.Vector3((sx / TELA.w) * 2 - 1, -(cy / TELA.h) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize();
    const corta = (dir) => cam.position.clone().addScaledVector(dir, P0.clone().sub(cam.position).dot(fh) / dir.dot(fh));
    const a = corta(raio(r.left)), b = corta(raio(r.right));
    const centro = a.clone().add(b).multiplyScalar(0.5);
    this.grupo.position.copy(centro);
    // de pé no mundo, virado em parte para a câmera (assim a espessura aparece sem mostrar demais a parte de baixo)
    const praCam = cam.position.clone().sub(centro).normalize();
    this.grupo.lookAt(centro.clone().add(fh.clone().negate().lerp(praCam, AJUSTE.logo3d.inclina).normalize()));
    this.grupo.scale.setScalar(a.distanceTo(b) / this.largura);
    this.grupo.updateMatrixWorld();
    this.posto = true;
  }
  // a cada quadro, depois da câmera do prédio
  quadro(t, cam) {
    const L = AJUSTE.logo, S = L.some, ti = tCarga < 0 ? -1 : t - tCarga, rol = scrollY / innerHeight;
    const em = (a, b) => (ti < 0 ? 0 : suave(clamp01((ti - a) / (b - a))));
    if (ti >= 0 && !this.posto) this.posiciona(cam);
    this.desenho = em(S.desenho[0], S.desenho[1]);
    this.p = em(S.revela[0], S.revela[1]);
    this.some = ti < 0 ? 0 : suave(prog(rol, S.consome[0], S.consome[1]));
    const U = this.U;
    U.uDesenho.value = this.desenho; U.uP.value = this.p; U.uSome.value = this.some;
    U.uLuz.value = 0.5 + mouseSuave.x * 1.1 + Math.sin(t * 0.17) * 0.22;
    this.grupo.visible = this.posto && this.desenho > 0.001 && this.some < 0.999;
  }
}
let LOGO3D = null;

// o fio da condução (seção 4): a mesma linguagem do projeto ao real, numa linha. À frente, o fio é traço de projeto
// (tracejado frio com marcas de cota) e os marcos das etapas são losangos só em contorno. A frente fica parada na tela
// e a condução passa por ela; ela revela a linha como revela os títulos: um trecho em brasa na ponta e a luz que se
// dispersa ao longo da linha para a esquerda (um brilho em linha, sem bola). Cada marco acende com um pulso.
const GLSL_FIO = /* glsl */`
uniform float uX0, uS0, uS1, uF, uW, uH, uDpr, uN; uniform float uNos[8], uAtiv[8]; uniform vec3 uOuro, uTraco, uCreme; varying vec2 vUv;
vec3 fioCor; float fioA; vec3 fioBrasa;
void fio(){
  float x = vUv.x * uW, dy = (vUv.y - 0.5) * uH, s = x - uX0, px = 1.0 / uDpr;
  float dentro = smoothstep(uS0 - 1.0, uS0, s) * (1.0 - smoothstep(uS1, uS1 + 1.0, s));
  // a frente da linha, como a dos títulos: borda que respira devagar
  float d = uF + fbmT(vec3(s * 0.004, 0.37, uTempo * 0.05)) * 14.0 - s;            // px atrás da frente (positivo = revelado)
  float rev = smoothstep(-1.5, 1.5, d);
  float l1 = 1.0 - smoothstep(0.5, 0.5 + 1.5 * px, abs(dy));
  float l15 = 1.0 - smoothstep(0.8, 0.8 + 1.5 * px, abs(dy));
  float traco = step(fract(s / 9.0), 0.55);                                        // o tracejado do projeto
  float marca = (1.0 - smoothstep(0.5, 0.5 + 1.5 * px, abs(mod(s, 64.0) - 32.0))) * (1.0 - smoothstep(3.5, 4.5, abs(dy)));   // cotas
  float proj = (l1 * traco * 0.55 + marca * 0.4) * (1.0 - rev) * dentro;
  float aquece = 0.0;
  float aro = exp(-max(d, 0.0) / 120.0) * rev * l15 * dentro;                       // a brasa: acesa na ponta, some devagar para a esquerda
  float rastro = exp(-max(d, 0.0) / 620.0) * rev;                                    // a luz que se dispersa, longa, para a esquerda
  float nevoa = exp(-(dy * dy) / 26.0) * exp(-max(d, 0.0) / 260.0) * rev * dentro;  // névoa fina colada na linha, só no que já foi revelado
  float ouro = l15 * rev * dentro;
  float nosP = 0.0, nosR = 0.0, pulso = 0.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) >= uN) break;
    vec2 q = vec2(s - uNos[i], dy);
    float m = abs(q.x) + abs(q.y);
    float aceso = step(uNos[i], uF);
    nosP += (1.0 - smoothstep(0.6, 0.6 + 1.5 * px, abs(m - 6.5))) * (1.0 - aceso);
    nosR += (1.0 - smoothstep(6.0, 6.0 + 1.5 * px, m)) * aceso;
    float t = uTempo - uAtiv[i];
    if (uAtiv[i] > 0.0 && t < 1.8) { float r = 7.0 + t * 70.0; pulso += (1.0 - smoothstep(0.0, 1.6, abs(m - r))) * (1.0 - t / 1.8) * 0.7; }
  }
  vec3 assentado = mix(uOuro * 0.85, uCreme, 0.25);                                  // o fio depois que a luz passa
  fioCor = uTraco * (proj + nosP * 0.7) * 0.85 + uOuro * aquece * 0.7 + assentado * ouro * (0.7 + 0.9 * rastro)
         + uOuro * (nosR * 1.5 + pulso + nevoa * 0.22);
  fioBrasa = uOuro * (aro * 3.2 + ouro * rastro * 1.1);
  fioA = clamp(proj * 0.9 + nosP * 0.7 + aquece * 0.6 + ouro + aro + nosR + pulso + nevoa * 0.3, 0.0, 1.0);
}`;
class FioConducao {
  constructor() {
    this.U = { uX0: { value: 0 }, uS0: { value: 0 }, uS1: { value: 0 }, uF: { value: -1e4 }, uW: { value: 1 }, uH: { value: 160 },
      uDpr: { value: 1 }, uN: { value: 0 }, uNos: { value: new Array(8).fill(1e6) }, uAtiv: { value: new Array(8).fill(-1) },
      uOuro: { value: AJUSTE.ouro }, uTraco: { value: AJUSTE.traco }, uCreme: { value: AJUSTE.creme }, uTempo: TEMPO, tRuido: { value: RUIDO },
      uExpo: SAIDA.uniforms.uExpo, uGanho: { value: AJUSTE.titulos.brilho }, uOpac: OPAC_COND };
    const geo = new THREE.PlaneGeometry(1, 1);
    this.quad = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.U, vertexShader: VERT_TEXTO,
      fragmentShader: GLSL_BASE + GLSL_SAIDA + 'uniform float uExpo, uOpac;\n' + GLSL_FIO + /* glsl */`
        void main(){ fio(); float o = fioA * uOpac; gl_FragColor = vec4(tela(aces((fioCor + fioBrasa) * uExpo)) * o, o); }` }));
    this.quadBrasa = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: this.U, vertexShader: VERT_TEXTO,
      fragmentShader: GLSL_BASE + 'uniform float uGanho, uOpac;\n' + GLSL_FIO + /* glsl */`
        void main(){ fio(); gl_FragColor = vec4(fioBrasa * uGanho * 0.5 * uOpac, 1.0); }` }));
    for (const q of [this.quad, this.quadBrasa]) { q.frustumCulled = false; q.visible = false; }
    OVERLAY.cena.add(this.quad); OVERLAY.brasa.add(this.quadBrasa);
  }
  // y = altura do fio na tela (px, de cima)
  atualiza(visivel, y) {
    this.quad.visible = this.quadBrasa.visible = visivel;
    if (!visivel) return;
    const h = this.U.uH.value;
    for (const q of [this.quad, this.quadBrasa]) { q.scale.set(TELA.w, h, 1); q.position.set(TELA.w / 2, TELA.h - y, 0); }
    this.U.uW.value = TELA.w; this.U.uDpr.value = renderer.getPixelRatio();
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// 8. Imagem final: cada cena vai para uma imagem em alta faixa (com antisserrilhado por amostras); na passagem entre
//    cenas, a frente da home troca uma pela outra; depois o brilho, a saída (tone mapping, vinheta, grão) e, por
//    último, os títulos dourados.
// ---------------------------------------------------------------------------------------------------------------------
const canvas = document.createElement('canvas');
canvas.id = 'cena';
document.body.prepend(canvas);
// tamanho do canvas: a largura da janela e a altura "grande" da tela (no celular não muda quando a barra some)
// largura útil da tela: a do próprio canvas. No Mac com mouse (ou "mostrar barras sempre"), a barra de rolagem ocupa
// uns 15 px e a janela (larguraTela()) fica mais larga que a página; usar a janela espremia na horizontal tudo o que é
// desenhado por cima do 3D (os títulos dourados e o nome), e a troca para o texto da página aparecia como uma "comprimida"
const larguraTela = () => canvas.clientWidth || document.documentElement.clientWidth || innerWidth;
const TELA = { w: larguraTela(), h: canvas.clientHeight || innerHeight };
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
} catch (e) {
  document.getElementById('carregando')?.classList.add('fora');
  document.querySelectorAll('.bloco').forEach((b) => b.classList.add('visivel'));
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, AJUSTE.qualidade.dprTela));
renderer.setSize(TELA.w, TELA.h, false);
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
const MSAA = renderer.extensions.has('EXT_color_buffer_float') ? AJUSTE.qualidade.msaa : 0;
const opRT = { type: THREE.HalfFloatType, samples: MSAA, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
const rtA = new THREE.WebGLRenderTarget(1, 1, opRT), rtB = new THREE.WebGLRenderTarget(1, 1, opRT);
const rtMix = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

// passagem entre cenas: a mesma da home entre a capacidade e as obras (ValcoreFX, modo 2, "papel iluminado"), com os
// mesmos números e a mesma borda de nuvem por cima (a parte que o João aprovou). Na home o que entra é o papel creme;
// aqui as duas cenas são escuras, então o papel vira só uma borda: uma tira fina e irregular, branca no alto, creme e
// com um fio de brasa embaixo (como papel queimando), e logo atrás dela já é a cena nova, só aquecida de leve pelo
// dourado (sem névoa cinza). À frente da borda, a mesma luz suave e as fagulhas cintilando.
// O 3D é arrastado pela passagem, como no Igloo: a cena que sai é empurrada para cima (acelerando) e a que entra sobe
// de baixo e assenta (desacelerando); perto da borda, um leve deslocamento e uma separação de cor, como uma refração.
const MISTURA = passo(GLSL_BASE + /* glsl */`
  uniform sampler2D tA, tB; uniform float uP, uU, uAsp, uSuave, uAmp, uEscalaN, uDir, uLuz, uQuente, uFaixa, uDpr, uArrasto, uDesloc, uCor, uBordaD;
  // cada cena lida com o seu arrasto e, perto da borda, com a cor separada (vermelho e azul um pouco para os lados)
  vec3 lerCena(sampler2D tx, vec2 uv, float sep){
    if (sep < 0.00005) return texture2D(tx, uv).rgb;                 // longe da borda: uma leitura só
    vec2 o = vec2(0.0, sep);
    return vec3(texture2D(tx, uv + o).r, texture2D(tx, uv).g, texture2D(tx, uv - o).b);
  }
  varying vec2 vUv;
  // o mesmo tipo de ruído da home (valor em 0..1, liso, que se repete), lido da textura 3D da página
  float N(vec2 p){ vec2 n = texture(tRuido, vec3(p, 0.43)).rg; return n.x * 0.66 + n.y * 0.34; }
  void main(){
    vec2 uv = vUv; float asp = uAsp, t = uTempo;
    vec2 ap = vec2(uv.x * asp, uv.y) * uEscalaN;
    vec2 q = vec2(N(ap * 0.31 + vec2(0.0, t * 0.011)), N(ap * 0.29 + vec2(0.52, 0.13) - vec2(t * 0.009, 0.0)));
    float cloud = N(ap * 0.36 + (q - 0.5) * 0.7 + vec2(t * 0.004, -t * 0.006)) * 0.58 + N(ap * 0.95 + q * 0.5) * 0.26 + N(ap * 2.4 + q * 0.9) * 0.16;
    float fine = N(ap * 3.7 + q * 0.4);
    float radial = length((uv - vec2(0.5, -0.2)) * vec2(asp, 1.0)) / max(asp, 1.0);
    float th = mix(radial, uv.y, uDir) * 0.82 + ((cloud - 0.5) * 0.72 + (fine - 0.5) * 0.05) * uAmp;
    float d = mix(-0.5, 1.3, uP) - th;
    float sf = max(0.05, uSuave);
    float rag = (N(ap * 5.0 + q * 0.5) - 0.5) * 0.028 + (N(ap * 34.0) - 0.5) * 0.007;   // o rasgo irregular da borda
    float e = d + rag * sf;
    float novo = smoothstep(-0.0015 * sf, 0.0025 * sf, e);
    float nc = 1.0 - novo;
    float perto = exp(-max(-e, 0.0) / (0.012 * sf)) * nc;              // a luz colada à frente, do lado que sai
    float quente = exp(-max(e, 0.0) / (0.02 * sf)) * novo;             // o papel superexposto colado na borda
    float largura = uFaixa * sf * (0.35 + 0.9 * N(ap * 1.7 + q * 0.6 + 3.1));   // a tira de papel, de largura irregular
    float papel = novo * (1.0 - smoothstep(largura * 0.55, largura, e));
    float queima = exp(-abs(e - largura * 0.8) / (0.003 * sf)) * novo;           // o fio de brasa na borda de baixo da tira
    float calor = exp(-max(e, 0.0) / (0.05 * sf)) * novo;                         // o calor dourado na cena nova
    float halo = exp(-max(-d, 0.0) / (0.07 * sf)) * nc;                // o halo largo e suave
    vec2 fA = gl_FragCoord.xy / (5.0 * max(1.0, uDpr * 1.6 / 1.5));    // fagulhas: células de 5 px da home
    float h1 = fract(sin(dot(floor(fA), vec2(127.1, 311.7))) * 43758.5453);
    float pisca = max(0.45 + 0.55 * sin(t * 2.6 + fract(h1 * 17.31) * 40.0), 0.0);
    float fag = step(0.972, h1) * smoothstep(0.5, 0.05, length(fract(fA) - 0.5)) * pisca * exp(-max(-e, 0.0) / (0.03 * sf)) * nc;
    vec3 branco = vec3(1.0, 0.95, 0.86), dourado = vec3(1.0, 0.71, 0.39), creme = vec3(0.846, 0.791, 0.672);   // cores da home, em luz linear
    float naBorda = exp(-abs(d) / uBordaD);
    float torcao = (N(ap * 2.2 + q * 0.8 + 5.0) - 0.5) * uDesloc * naBorda;
    float sep = naBorda > 0.012 ? naBorda * uCor : 0.0;
    vec3 A = novo < 0.999 ? lerCena(tA, uv - vec2(0.0, uArrasto * uU * uU) + vec2(0.0, torcao), sep) : vec3(0.0);      // só onde ainda aparece
    vec3 cenaB = novo > 0.001 ? lerCena(tB, uv + vec2(0.0, uArrasto * (1.0 - uU) * (1.0 - uU)) - vec2(0.0, torcao), sep) : vec3(0.0);
    vec3 papelCor = mix(branco, creme, smoothstep(0.0, largura * 0.7, e));
    vec3 B = mix(cenaB, papelCor * uLuz, papel * uQuente);
    B = mix(B, branco * uLuz, quente * 0.5 * papel * uQuente);
    B += dourado * (queima * 0.55 + calor * 0.05) * uLuz;
    float cobreLuz = clamp(perto * 0.5 + halo * 0.1 + fag * 0.9, 0.0, 1.0);
    vec3 luz = branco * (perto * 0.6 + fag) * uLuz + dourado * halo * 0.16 * uLuz;
    gl_FragColor = vec4(B * novo + luz + A * (1.0 - clamp(novo + cobreLuz, 0.0, 1.0)), 1.0);
  }`, { tA: { value: null }, tB: { value: null }, uP: { value: 0 }, uTempo: TEMPO, tRuido: { value: RUIDO }, uDpr: DPR_CENA,
  uAsp: { value: 1 }, uSuave: { value: AJUSTE.passagem.suave }, uAmp: { value: AJUSTE.passagem.amp }, uEscalaN: { value: AJUSTE.passagem.escala },
  uDir: { value: AJUSTE.passagem.direcao }, uLuz: { value: AJUSTE.passagem.luz }, uQuente: { value: AJUSTE.passagem.quente }, uFaixa: { value: AJUSTE.passagem.faixa },
  uU: { value: 0 }, uArrasto: { value: AJUSTE.passagem.arrasto }, uDesloc: { value: AJUSTE.passagem.deslocamento }, uCor: { value: AJUSTE.passagem.cor }, uBordaD: { value: AJUSTE.passagem.borda } });
const telaMistura = new Tela(MISTURA);

// brilho (bloom) em cadeia de resoluções, como nos jogos atuais (Jimenez, Call of Duty: AW): desce com um filtro de
// 13 amostras (a primeira descida com média de Karis, que impede um pixel isolado de virar um quadrado brilhante) e
// sobe com um filtro em tenda, somando os níveis. Só o que passa do limiar (com joelho macio) brilha.
const FRAG_DESCE = /* glsl */`
  uniform sampler2D tFonte; uniform vec2 uTexel, uLimiar; uniform float uPrimeiro; varying vec2 vUv;
  vec3 s(vec2 o){ return texture2D(tFonte, vUv + o * uTexel).rgb; }
  float kw(vec3 c){ return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722))); }
  void main(){
    vec3 a = s(vec2(-2.0, 2.0)), b = s(vec2(0.0, 2.0)), c = s(vec2(2.0, 2.0));
    vec3 d = s(vec2(-2.0, 0.0)), e = s(vec2(0.0)), f = s(vec2(2.0, 0.0));
    vec3 g = s(vec2(-2.0, -2.0)), h = s(vec2(0.0, -2.0)), i = s(vec2(2.0, -2.0));
    vec3 j = s(vec2(-1.0, 1.0)), k = s(vec2(1.0, 1.0)), l = s(vec2(-1.0, -1.0)), m = s(vec2(1.0, -1.0));
    vec3 cor;
    if (uPrimeiro > 0.5) {
      vec3 g0 = (j + k + l + m) * 0.25, g1 = (a + b + d + e) * 0.25, g2 = (b + c + e + f) * 0.25, g3 = (d + e + g + h) * 0.25, g4 = (e + f + h + i) * 0.25;
      float w0 = kw(g0) * 0.5, w1 = kw(g1) * 0.125, w2 = kw(g2) * 0.125, w3 = kw(g3) * 0.125, w4 = kw(g4) * 0.125;
      cor = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
      float br = max(cor.r, max(cor.g, cor.b));
      float mole = clamp(br - uLimiar.x + uLimiar.y, 0.0, 2.0 * uLimiar.y); mole = mole * mole / (4.0 * uLimiar.y + 1e-5);
      cor *= max(mole, br - uLimiar.x) / max(br, 1e-5);
    } else {
      cor = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
    }
    gl_FragColor = vec4(cor, 1.0);
  }`;
const FRAG_SOBE = /* glsl */`
  uniform sampler2D tFonte; uniform vec2 uTexel; varying vec2 vUv;
  vec3 s(vec2 o){ return texture2D(tFonte, vUv + o * uTexel).rgb; }
  void main(){
    vec3 c = s(vec2(0.0)) * 4.0 + (s(vec2(-1.0, 0.0)) + s(vec2(1.0, 0.0)) + s(vec2(0.0, 1.0)) + s(vec2(0.0, -1.0))) * 2.0
           + s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0));
    gl_FragColor = vec4(c / 16.0, 1.0);
  }`;
class Brilho {
  constructor(niveis) {
    const op = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.mips = Array.from({ length: niveis }, () => new THREE.WebGLRenderTarget(1, 1, op));
    this.desce = passo(FRAG_DESCE, { tFonte: { value: null }, uTexel: { value: new THREE.Vector2() }, uPrimeiro: { value: 0 },
      uLimiar: { value: new THREE.Vector2(AJUSTE.brilho.limiar, AJUSTE.brilho.joelho) } });
    this.sobe = passo(FRAG_SOBE, { tFonte: { value: null }, uTexel: { value: new THREE.Vector2() } }, { transparent: true, blending: THREE.AdditiveBlending });
    this.tDesce = new Tela(this.desce); this.tSobe = new Tela(this.sobe);
  }
  tamanho(w, h) { for (const m of this.mips) { w = Math.max(1, Math.round(w / 2)); h = Math.max(1, Math.round(h / 2)); m.setSize(w, h); } }
  render(r, fonte, fw, fh) {
    const auto = r.autoClear;
    r.autoClear = true;
    let src = fonte, sw = fw, sh = fh;
    for (let i = 0; i < this.mips.length; i++) {
      const U = this.desce.uniforms;
      U.tFonte.value = src; U.uTexel.value.set(1 / sw, 1 / sh); U.uPrimeiro.value = i === 0 ? 1 : 0;
      r.setRenderTarget(this.mips[i]); this.tDesce.render(r);
      src = this.mips[i].texture; sw = this.mips[i].width; sh = this.mips[i].height;
    }
    r.autoClear = false;
    for (let i = this.mips.length - 1; i > 0; i--) {
      const U = this.sobe.uniforms;
      U.tFonte.value = this.mips[i].texture; U.uTexel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
      r.setRenderTarget(this.mips[i - 1]); this.tSobe.render(r);
    }
    r.autoClear = auto;
    return this.mips[0].texture;
  }
}
const brilho = new Brilho(AJUSTE.brilho.niveis);

// saída: soma o brilho, escurece as bordas de leve (e o centro, quando um título pede foco), aplica o tone mapping
// (ACES, o mesmo da versão aprovada do latão), converte para a tela e põe um grão fino que também tira as faixas
const SAIDA = passo(/* glsl */`
  uniform sampler2D tCena, tBrilho; uniform float uBrilho, uExpo, uVinheta, uGrao, uFoco, uTempo; uniform vec2 uRes;
  varying vec2 vUv;
  ${GLSL_SAIDA}
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  // antisserrilhado de saída (FXAA, Lottes): acha a direção da borda pelo brilho dos vizinhos e mistura ao longo dela
  uniform float uAA;
  float lum(vec3 c){ return dot(sqrt(clamp(c, 0.0, 4.0)), vec3(0.299, 0.587, 0.114)); }
  vec3 cena(vec2 uv){
    vec3 m = texture2D(tCena, uv).rgb;
    if (uAA < 0.5) return m;
    vec2 px = 1.0 / uRes;
    float lNW = lum(texture2D(tCena, uv + vec2(-1.0, -1.0) * px).rgb), lNE = lum(texture2D(tCena, uv + vec2(1.0, -1.0) * px).rgb);
    float lSW = lum(texture2D(tCena, uv + vec2(-1.0, 1.0) * px).rgb), lSE = lum(texture2D(tCena, uv + vec2(1.0, 1.0) * px).rgb);
    float lM = lum(m);
    float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
    if (lMax - lMin < max(0.04, lMax * 0.12)) return m;
    vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
    float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
    dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + red), vec2(-8.0), vec2(8.0)) * px;
    vec3 a = 0.5 * (texture2D(tCena, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tCena, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
    vec3 b = a * 0.5 + 0.25 * (texture2D(tCena, uv - dir * 0.5).rgb + texture2D(tCena, uv + dir * 0.5).rgb);
    float lB = lum(b);
    return (lB < lMin || lB > lMax) ? a : b;
  }
  void main(){
    vec3 c = cena(vUv) + texture2D(tBrilho, vUv).rgb * uBrilho;
    vec2 q = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    float r = length(q);
    c *= (1.0 - uVinheta * smoothstep(0.45, 1.25, r)) * (1.0 - uFoco * 0.42 * (1.0 - smoothstep(0.1, 0.75, r)));
    c = tela(aces(c * uExpo));
    float g = h(gl_FragCoord.xy + fract(uTempo * 7.13) * 317.0) + h(gl_FragCoord.xy * 1.37 + fract(uTempo * 3.71) * 191.0) - 1.0;
    gl_FragColor = vec4(c + g * uGrao, 1.0);
  }`, { tCena: { value: null }, tBrilho: { value: null }, uBrilho: { value: AJUSTE.brilho.forca }, uExpo: { value: AJUSTE.saida.exposicao },
  uVinheta: { value: AJUSTE.saida.vinheta }, uGrao: { value: AJUSTE.saida.grao }, uFoco: { value: 0 }, uTempo: TEMPO, uRes: { value: new THREE.Vector2(1, 1) },
  uAA: { value: 0 } });
const telaSaida = new Tela(SAIDA);
SAIDA.uniforms.uAA.value = AJUSTE.qualidade.aa || !MSAA ? 1 : 0;

// qual cena aparece (e com qual ela troca na passagem)
const MIX = { a: PRED, b: SIMB, m: 0, u: 0 };
function cenaNaImagem(c, rt) {
  if (c === PRED && PRED.sombraPendente > 0) { renderer.shadowMap.needsUpdate = true; PRED.sombraPendente--; }
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(c.cena, c.camera);
}
function renderiza() {
  const r = renderer;
  let alvo;
  if (MIX.m <= 0.0001 || !MIX.b) { cenaNaImagem(MIX.a, rtA); alvo = rtA; }
  else if (MIX.m >= 0.9999) { cenaNaImagem(MIX.b, rtA); alvo = rtA; }
  else {
    cenaNaImagem(MIX.a, rtA); cenaNaImagem(MIX.b, rtB);
    MISTURA.uniforms.tA.value = rtA.texture; MISTURA.uniforms.tB.value = rtB.texture; MISTURA.uniforms.uP.value = MIX.m; MISTURA.uniforms.uU.value = MIX.u;
    r.setRenderTarget(rtMix); telaMistura.render(r); alvo = rtMix;
  }
  // a brasa dos títulos entra na imagem da cena antes do brilho (é ela que faz o título brilhar de verdade)
  if (OVERLAY.temBrasa) { const a = r.autoClear; r.autoClear = false; r.setRenderTarget(alvo); r.render(OVERLAY.brasa, OVERLAY.camera); r.autoClear = a; }
  const hdr = alvo.texture;
  const bt = brilho.render(r, hdr, rtA.width, rtA.height);
  SAIDA.uniforms.tCena.value = hdr; SAIDA.uniforms.tBrilho.value = bt;
  r.setRenderTarget(null); telaSaida.render(r);
  const auto = r.autoClear; r.autoClear = false;
  r.render(OVERLAY.cena, OVERLAY.camera);
  r.autoClear = auto;
}

// resolução do 3D: limitada pela quantidade de pixels (não pela densidade da tela) e ajustada sozinha se a máquina não
// der conta (cai 10% quando a média passa de 45 ms… sobe de novo quando sobra fôlego; para de mexer depois de 4 idas e
// vindas, para não ficar oscilando)
const QUAL = { escala: 1, amostras: [], ultima: 0, viradas: 0, ultimoSentido: 0, lentas: 0, trocaCena: 0, cena: 'pred' };
function dprCena() {
  const lim = Math.sqrt(AJUSTE.qualidade.pixels3D / Math.max(1, TELA.w * TELA.h));
  return Math.max(0.5, Math.min(devicePixelRatio || 1, lim) * QUAL.escala);
}
function dimensionaImagem() {
  const d = dprCena(), w = Math.max(1, Math.round(TELA.w * d)), h = Math.max(1, Math.round(TELA.h * d));
  rtA.setSize(w, h); rtB.setSize(w, h); rtMix.setSize(w, h); brilho.tamanho(w, h);
  DPR_CENA.value = d / 1.6;
  SAIDA.uniforms.uRes.value.set(w, h);
  TELA_PX.value.set(w, h);
}
function avaliaQualidade(dt, t) {
  // não mede nos primeiros 6 s depois da abertura nem logo depois de uma troca de cena (são soluços de uma vez só:
  // antes eles derrubavam a resolução e a pessoa via o 3D serrilhado justo na primeira impressão)
  if (tCarga < 0 || t - tCarga < 6 || t - QUAL.trocaCena < 2.5 || document.hidden || QUAL.viradas >= 4) { QUAL.amostras.length = 0; return; }
  QUAL.amostras.push(dt);
  if (QUAL.amostras.length < 90) return;
  const ord = QUAL.amostras.sort((a, b) => a - b), med = ord[45];
  QUAL.amostras.length = 0;
  if (t - QUAL.ultima < 2) return;
  let sentido = 0;
  // só cai depois de duas medições lentas seguidas; sobe assim que sobra fôlego
  if (med > 0.026 && QUAL.escala > AJUSTE.qualidade.escalaMin) { QUAL.lentas++; if (QUAL.lentas >= 2) { sentido = -1; QUAL.lentas = 0; } }
  else { QUAL.lentas = 0; if (med < 0.0175 && QUAL.escala < 1) sentido = 1; }
  if (!sentido) return;
  if (QUAL.ultimoSentido && sentido !== QUAL.ultimoSentido) QUAL.viradas++;
  QUAL.ultimoSentido = sentido;
  QUAL.escala = Math.min(1, Math.max(AJUSTE.qualidade.escalaMin, QUAL.escala + (sentido < 0 ? -0.08 : 0.1)));
  QUAL.ultima = t;
  dimensionaImagem();
}

// ---------------------------------------------------------------------------------------------------------------------
// 9. Cursor: sobre a peça, o gesto deixa a energia (o rastro); clicar e arrastar gira um pouco e volta com mola
// ---------------------------------------------------------------------------------------------------------------------
const raio = new THREE.Raycaster();
const ponteiro = new THREE.Vector2();
const mouse = new THREE.Vector2(), mouseSuave = new THREE.Vector2();
const PONT = { ativo: false, sobrePredio: false, sobreSimbolo: false };
let cenaVisivel = 'pred';
addEventListener('pointermove', (e) => {
  mouse.set(e.clientX / TELA.w - 0.5, e.clientY / TELA.h - 0.5);
  ponteiro.set((e.clientX / TELA.w) * 2 - 1, -(e.clientY / TELA.h) * 2 + 1);
  PONT.ativo = e.pointerType !== 'touch';
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { PONT.ativo = false; });
const _o = new THREE.Vector3(), _hit = new THREE.Vector3();
function atualizaCursor() {
  PONT.sobrePredio = false; PONT.sobreSimbolo = false;
  if (!PONT.ativo || ARRASTO.ativo) { SIMB.rastro.sai(); PRED.rastro.sai(); }
  else if (cenaVisivel === 'simb' && SIMB.grupo) {
    raio.setFromCamera(ponteiro, SIMB.camera);
    const hit = raio.intersectObjects(SIMB.reais.filter((o) => o.visible), false)[0];
    if (hit) {
      const p = SIMB.grupo.worldToLocal(_hit.copy(hit.point)), n = hit.face.normal;
      const d = Math.max(0, SIMB.frenteZ - p.z) * AJUSTE.energia.desdobra;      // numa lateral: o ponto desdobrado
      SIMB.rastro.marca(p.x + n.x * d, p.y + n.y * d); PONT.sobreSimbolo = true;
    } else SIMB.rastro.sai();
  } else if (cenaVisivel === 'pred' && PRED.pronto) {
    // o prédio é tocado num plano na fachada (rápido e suficiente para a energia e as cotas)
    raio.setFromCamera(ponteiro, PRED.camera);
    const o = raio.ray.origin, d = raio.ray.direction, t = (0.6 - o.z) / d.z;
    _o.copy(o).addScaledVector(d, t);
    if (t > 0 && Math.abs(_o.x) < 21.5 && _o.y > -0.3 && _o.y < 11.2) { PRED.rastro.marca(_o.x, _o.y); PONT.sobrePredio = true; } else PRED.rastro.sai();
  }
  if (!ARRASTO.ativo) document.documentElement.style.cursor = PONT.sobreSimbolo ? 'grab' : '';
}
// arrastar: gira com resistência (como um elástico) e, ao soltar, uma mola leva de volta ao lugar
const ARRASTO = { ativo: false, x0: 0, y0: 0, yaw: 0, pitch: 0, vy: 0, vp: 0, alvoYaw: 0, alvoPitch: 0 };
const elastico = (v, max) => max * Math.tanh(v / max);
addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' || e.button !== 0 || e.target.closest('a, button')) return;
  ARRASTO.ativo = true; ARRASTO.x0 = e.clientX - ARRASTO.alvoYaw / 0.004; ARRASTO.y0 = e.clientY - ARRASTO.alvoPitch / 0.003;
  document.documentElement.style.cursor = 'grabbing'; document.body.style.userSelect = 'none';
});
addEventListener('pointermove', (e) => {
  if (!ARRASTO.ativo) return;
  ARRASTO.alvoYaw = elastico((e.clientX - ARRASTO.x0) * 0.004, 0.6);
  ARRASTO.alvoPitch = elastico((e.clientY - ARRASTO.y0) * 0.003, 0.25);
});
addEventListener('pointerup', () => {
  if (!ARRASTO.ativo) return;
  ARRASTO.ativo = false; ARRASTO.alvoYaw = 0; ARRASTO.alvoPitch = 0;
  document.documentElement.style.cursor = ''; document.body.style.userSelect = '';
});
function atualizaArrasto(dt) {
  if (ARRASTO.ativo) {
    const k = 1 - Math.exp(-dt * 16);
    ARRASTO.yaw += (ARRASTO.alvoYaw - ARRASTO.yaw) * k; ARRASTO.pitch += (ARRASTO.alvoPitch - ARRASTO.pitch) * k;
    ARRASTO.vy = 0; ARRASTO.vp = 0;
  } else {
    const k = 38, c = 8.5, h = Math.min(dt, 0.033);
    ARRASTO.vy += (-k * ARRASTO.yaw - c * ARRASTO.vy) * h; ARRASTO.yaw += ARRASTO.vy * h;
    ARRASTO.vp += (-k * ARRASTO.pitch - c * ARRASTO.vp) * h; ARRASTO.pitch += ARRASTO.vp * h;
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// 10. Rolagem (macia na roda do mouse; teclado, barra e toque continuam nativos), andamento das seções, entrada dos
//     blocos de texto e as guias que ligam cada pilar a um ponto do símbolo
// ---------------------------------------------------------------------------------------------------------------------
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const prog = (v, a, b) => clamp01((v - a) / (b - a));
const suave = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const ROLA = { alvo: scrollY, animando: false };
if (!REDUZ) {
  addEventListener('wheel', (e) => {
    if (e.ctrlKey) return;
    e.preventDefault();
    const max = document.documentElement.scrollHeight - innerHeight;
    ROLA.alvo = Math.min(max, Math.max(0, (ROLA.animando ? ROLA.alvo : scrollY) + e.deltaY * (e.deltaMode === 1 ? 40 : 1)));
    ROLA.animando = true;
  }, { passive: false });
}
addEventListener('scroll', () => { if (!ROLA.animando) ROLA.alvo = scrollY; }, { passive: true });
function rolagemSuave(dt) {
  if (!ROLA.animando) return;
  const y = scrollY + (ROLA.alvo - scrollY) * (1 - Math.exp(-dt * AJUSTE.rolagem));
  if (Math.abs(ROLA.alvo - y) < 0.6) { scrollTo(0, ROLA.alvo); ROLA.animando = false; } else scrollTo(0, y);
}
const SEC = ['hero', 'proposito', 'passagem1', 'trabalhar', 'passagem2', 'cta', 'rodape'].reduce((o, id) => (o[id] = document.getElementById(id), o), {});
const FRASE = document.querySelector('#proposito .frase'), TITULO_PROP = document.querySelector('#proposito .titulo-2');
const INTRO3 = document.querySelector('.trabalhar .intro');
// versão de teste da abertura (a, b, c, d; vazio = a atual) e o enquadramento do prédio nela
const HERO_V = (document.getElementById('hero') && document.getElementById('hero').dataset.v) || '';
const HERO_DESL = (CELULAR ? AJUSTE.heroisCel : AJUSTE.herois)[HERO_V] || [0, 0];
// andamento: 0 quando a seção entra por baixo, 1 quando sai por cima
const andamento = (el) => { const r = el.getBoundingClientRect(); return clamp01((innerHeight - r.top) / (r.height + innerHeight)); };
// percurso: 0 quando o topo da seção chega no topo da tela, 1 quando o fim dela chega no fim da tela
const percurso = (el) => { const r = el.getBoundingClientRect(); return clamp01(-r.top / Math.max(1, r.height - innerHeight)); };
// blocos de texto: entram (régua + linhas subindo) quando chegam a 82% da tela, e saem se a pessoa voltar
const BLOCOS = [...document.querySelectorAll('.bloco')];
BLOCOS.forEach((b) => b.querySelectorAll('.sobe').forEach((s, i) => s.style.setProperty('--i', i)));
function atualizaBlocos() {
  if (tCarga < 0) return;
  for (const b of BLOCOS) {
    const r = b.getBoundingClientRect();
    if (r.top < innerHeight * (b.closest('.hero') ? 1 : 0.82) && r.bottom > 0) b.classList.add('visivel');
    else if (r.top > innerHeight * 0.96) b.classList.remove('visivel');
  }
}
// guias: do ponto do símbolo até o começo do texto de cada pilar (diagonal e depois horizontal, como uma cota)
const svgGuias = document.getElementById('guias');
const GUIAS = [...document.querySelectorAll('.pilar')].map((el, i) => {
  const g = document.createElementNS(NS, 'g'), linha = document.createElementNS(NS, 'path'), ponto = document.createElementNS(NS, 'circle');
  linha.setAttribute('pathLength', '1'); ponto.setAttribute('r', '3.5');
  g.append(linha, ponto); svgGuias.append(g);
  return { el, g, linha, ponto, ancora: new THREE.Vector3(...ANCORAS[i % ANCORAS.length]), dir: el.classList.contains('esq') ? -1 : 1, rotulo: el.querySelector('.rotulo') };
});
const _anc = new THREE.Vector3();
function desenhaGuias() {
  const ativo = cenaVisivel === 'simb' && !CELULAR && SIMB.grupo;
  // primeiro lê tudo da página, depois escreve (ler e escrever alternado força o navegador a recalcular o layout)
  const medidas = GUIAS.map((gu) => ({ rr: gu.rotulo.getBoundingClientRect(), rb: gu.el.getBoundingClientRect(), visivel: gu.el.classList.contains('visivel') }));
  GUIAS.forEach((gu, i) => {
    const { rr, rb, visivel } = medidas[i];
    const on = ativo && visivel && rr.top > 80 && rr.top < innerHeight * 0.9;       // só com o rótulo na tela
    gu.g.classList.toggle('on', !!on);
    if (!on) return;
    _anc.copy(gu.ancora); SIMB.grupo.localToWorld(_anc); _anc.project(SIMB.camera);
    const ax = (_anc.x * 0.5 + 0.5) * TELA.w, ay = (-_anc.y * 0.5 + 0.5) * TELA.h;
    const tx = gu.dir > 0 ? rb.left - 18 : rb.right + 18, ty = rr.top + rr.height / 2;
    const ex = tx - gu.dir * Math.min(90, Math.abs(tx - ax) * 0.35);
    gu.linha.setAttribute('d', `M${ax.toFixed(1)},${ay.toFixed(1)} L${ex.toFixed(1)},${ty.toFixed(1)} L${tx.toFixed(1)},${ty.toFixed(1)}`);
    gu.ponto.setAttribute('cx', ax.toFixed(1)); gu.ponto.setAttribute('cy', ay.toFixed(1));
  });
}

// como conduzimos: a seção fica presa na tela e a rolagem anda a faixa para a esquerda (1 px de rolagem = 1 px de
// faixa). A frente de revelação fica parada na tela e segue a rolagem com inércia; o que passa por ela acende
const COND = { sec: document.getElementById('conducao'), F: -1e4, percurso: 1, frenteX: 0, fioY: 0, s0: 0, s1: 0, nos: [], ativ: [], fio: null };
if (COND.sec) {
  COND.trilho = COND.sec.querySelector('.trilho'); COND.faixa = COND.sec.querySelector('.faixa'); COND.cab = COND.sec.querySelector('.cab');
  COND.ref = COND.sec.querySelector('.fio-ref'); COND.etapas = [...COND.sec.querySelectorAll('.etapa')];
  COND.nums = COND.etapas.map((e) => e.querySelector('.num'));
  [COND.cab, ...COND.etapas].forEach((b) => b.querySelectorAll('.sobe').forEach((s, i) => s.style.setProperty('--i', i)));
}
function medeConducao() {
  if (!COND.sec) return;
  const W = larguraTela();
  COND.faixa.style.transform = 'none';
  COND.fioY = COND.ref.offsetTop;
  COND.s0 = COND.cab.offsetLeft;
  COND.nos = COND.etapas.map((e) => e.offsetLeft);
  const ult = COND.etapas[COND.etapas.length - 1];
  COND.s1 = ult.offsetLeft + Math.min(ult.offsetWidth, W * 0.35);       // o fio termina logo depois do último marco
  COND.frenteX = W * AJUSTE.conducao.frente;
  // a faixa para com a última etapa ainda à vista (o marco perto da margem) e com o fio inteiro já revelado
  COND.percurso = Math.max(1, ult.offsetLeft - W * 0.08, COND.s1 - COND.frenteX + W * 0.04);
  // a saída é só na horizontal: a faixa segue para a esquerda até a última etapa sair da tela; enquanto isso a próxima
  // passagem já sobe por baixo (ela começa junto com a saída, por uma margem negativa)
  COND.saida = W * 0.08 + ult.offsetWidth + W * 0.14;
  COND.sec.style.height = (COND.percurso + COND.saida + innerHeight) + 'px';
  const p2 = document.getElementById('passagem2');
  if (p2) p2.style.marginTop = (-COND.saida) + 'px';
  COND.titulos = COND.etapas.map((e) => { const h = e.querySelector('.etapa-titulo'); return { el: h, s: e.offsetLeft + h.offsetLeft, w: h.offsetWidth }; });
  COND.ativ = COND.etapas.map((_, i) => COND.ativ[i] ?? -1);
}
// o andamento da tinta dourada num título da condução, para a frente da tinta coincidir com a brasa do fio
function pTituloConducao(tx) {
  const t = COND.titulos && COND.titulos.find((o) => o.el === tx.el);
  if (!t) return 0;
  const u = (COND.F - (t.s - tx.pad)) / (t.w + tx.pad * 2);
  return clamp01((u * 0.78 + 0.11 + 0.3) / 1.55);
}

// ---------------------------------------------------------------------------------------------------------------------
// 11. Quadro a quadro
// ---------------------------------------------------------------------------------------------------------------------
const relogio = new THREE.Clock();
let tCarga = -1;
const progressoBarra = document.getElementById('progresso');
// caminhos de câmera em curva contínua (sem parar a cada ponto): [andamento, posição, alvo, deslocamento da imagem]
function trilha(chaves) {
  return { ps: chaves.map((c) => c[0]), pos: new THREE.CatmullRomCurve3(chaves.map((c) => new THREE.Vector3(...c[1])), false, 'centripetal'),
    alvo: new THREE.CatmullRomCurve3(chaves.map((c) => new THREE.Vector3(...c[2])), false, 'centripetal'), desl: chaves.map((c) => c[3] || 0) };
}
function naTrilha(tr, p, pos, alvo) {
  const n = tr.ps.length;
  let i = 0;
  while (i < n - 2 && p > tr.ps[i + 1]) i++;
  const local = clamp01((p - tr.ps[i]) / (tr.ps[i + 1] - tr.ps[i]));
  const u = (i + local) / (n - 1);
  tr.pos.getPoint(u, pos); tr.alvo.getPoint(u, alvo);
  return lerp(tr.desl[i], tr.desl[i + 1], suave(local));
}
// abertura e propósito: maquete vista do alto em 3/4, girando devagar para a frente; sempre de longe
const CAM_PRED = trilha([
  [0.00, [-52, 40, 100], [-9, 2, -6], 0],
  [0.35, [-42, 36, 100], [-3, 3, -6], 0],
  [0.70, [-18, 33, 102], [0, 4, -6], 0],
  [1.00, [12, 30, 100], [1, 5, -6], 0],
]);
const CAM_PRED_CEL = trilha([
  [0.00, [-26, 72, 172], [0, 3, -6]],
  [0.35, [-20, 62, 168], [0, 4, -6]],
  [0.70, [-8, 54, 164], [0, 5, -6]],
  [1.00, [8, 48, 160], [0, 6, -6]],
]);
// chamada final e rodapé: foto de arquitetura (câmera nivelada, verticais retas, prédio embaixo, céu em cima) que
// recua devagar até o fim da página
const CAM_CTA = trilha([
  [0.00, [40, 8, 68], [4, 8, -6], 0.2],
  [0.55, [24, 8.5, 96], [0, 8.5, -6], 0.26],
  [1.00, [-6, 9, 128], [0, 9, -6], 0.31],
]);
const CAM_CTA_CEL = trilha([
  [0.00, [44, 8, 118], [2, 8, -6], 0.24],
  [0.55, [28, 8.5, 150], [0, 8.5, -6], 0.28],
  [1.00, [-6, 9, 186], [0, 9, -6], 0.31],
]);
// o alvo fica sempre no centro do logo: no começo só existe a forma da direita (ela aparece à direita, longe do texto
// da esquerda); as outras duas nascem à esquerda dela e o logo inteiro fica no centro. Nada desliza de lado.
const CAM_SIMB = trilha([
  [0.00, [2.30, -0.10, 4.60], [0, 0, 0]],
  [0.26, [1.95, 0.45, 5.60], [0, 0, 0]],
  [0.52, [0.65, 1.30, 8.00], [0, 0, 0]],
  [0.80, [-0.75, 2.70, 8.30], [0, 0, 0]],
  [1.00, [0.00, 4.30, 7.60], [0, 0, 0]],          // quadro final: o logo de frente, no centro da tela
]);
// gira a câmera em volta do alvo (o arrastar)
const _d = new THREE.Vector3(), _lado = new THREE.Vector3(), CIMA = new THREE.Vector3(0, 1, 0);
function orbita(cam, alvo, yaw, pitch) {
  _d.copy(cam.position).sub(alvo).applyAxisAngle(CIMA, -yaw);
  _lado.crossVectors(_d, CIMA).normalize();
  _d.applyAxisAngle(_lado, pitch);
  cam.position.copy(alvo).add(_d);
}
// valores amortecidos (a câmera segue a rolagem com inércia)
const AMORT = { pAb: 0, pCta: 0, pTrab: 0, pCond: 0, subida: 0, xa: 0, xb: 0 };
const _ld = new THREE.Vector3(), _ld2 = new THREE.Vector3();
const OPAC_COND = { value: 1 };   // a condução some por baixo da passagem que chega
const amortece = (k, alvo, dt, f = AJUSTE.camera) => (AMORT[k] += (alvo - AMORT[k]) * (1 - Math.exp(-dt * f)));
let ultimaFrente = -1;
function quadro() {
  const dt = Math.min(relogio.getDelta(), 0.1);
  const t = relogio.elapsedTime;
  TEMPO.value = t;
  rolagemSuave(dt);
  // o nome grande da abertura: andamento e posição primeiro (escrita), para as leituras do quadro já virem certas
  for (const tx of OVERLAY.textos) if (tx.modo === 'logo') { tx.anima(t); tx.move(); }
  atualizaArrasto(dt);
  atualizaBlocos();
  avaliaQualidade(dt, t);
  const maxRol = document.documentElement.scrollHeight - innerHeight;
  mouseSuave.lerp(mouse, 1 - Math.exp(-dt * 4));

  // andamento das seções
  const pHero = clamp01(scrollY / innerHeight);
  const rProp = SEC.proposito.getBoundingClientRect();
  const pAbertura = clamp01(scrollY / Math.max(1, rProp.bottom + scrollY - innerHeight));   // da abertura ao fim do propósito
  const pProp = percurso(SEC.proposito);
  // o andamento da frente é o mesmo da home: ritmo regular (a cobertura de verdade acontece no meio da curva)
  const curvaPassagem = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 0.14 + 0.34 * u + 0.42 * u * u * u);
  const u1 = prog(andamento(SEC.passagem1), AJUSTE.passagem.inicio, AJUSTE.passagem.fim), m1 = curvaPassagem(u1);
  const u2 = prog(andamento(SEC.passagem2), AJUSTE.passagem.inicio, AJUSTE.passagem.fim), m2 = curvaPassagem(u2);
  const pTrab = amortece('pTrab', percurso(SEC.trabalhar), dt, 5);
  const inicioCta = SEC.cta.getBoundingClientRect().top + scrollY - innerHeight;          // a chamada final entra por baixo
  const pFim = clamp01((scrollY - inicioCta) / Math.max(1, maxRol - inicioCta));           // ... até o fim da página
  if (m2 > 0) { MIX.a = SIMB; MIX.b = PRED; MIX.m = m2; MIX.u = u2; cenaVisivel = m2 > 0.5 ? 'pred' : 'simb'; }
  else { MIX.a = PRED; MIX.b = SIMB; MIX.m = m1; MIX.u = u1; cenaVisivel = m1 > 0.5 ? 'simb' : 'pred'; }
  if (cenaVisivel !== QUAL.cena) { QUAL.cena = cenaVisivel; QUAL.trocaCena = t; }
  const naCta = m2 > 0;
  // seção 3: quanto o texto de abertura já passou (0 quando aparece embaixo, 1 quando sai em cima) e, no celular, o
  // andamento de cada vão entre blocos de texto (0 enquanto o bloco de cima ainda cobre o símbolo, 1 quando o de baixo chega)
  let introSec3 = 0;
  const vaos = [0, 0, 0];
  if (INTRO3) {
    const ri = INTRO3.getBoundingClientRect();
    introSec3 = clamp01((innerHeight * 0.98 - ri.top) / (innerHeight * 0.95));
    if (CELULAR) {
      const blocos = [ri, ...GUIAS.map((g) => g.el.getBoundingClientRect())];
      for (let i = 0; i < 3 && i + 1 < blocos.length; i++) {
        const a = blocos[i].bottom + 56, b = blocos[i + 1].top - 56, cima = innerHeight * 0.34, baixo = innerHeight * 0.66;
        vaos[i] = suave(clamp01((cima - a) / Math.max(1, (b - a) - (baixo - cima))));
      }
    }
  }
  // como conduzimos: quanto a faixa andou e onde está a frente
  let pCond = 0, yTrilho = 0, condNaTela = false;
  if (COND.sec) {
    const r = COND.sec.getBoundingClientRect();
    const corrido = clamp01(-r.top / (COND.percurso + COND.saida)) * (COND.percurso + COND.saida);   // quanto já rolou presa
    pCond = corrido / (COND.percurso + COND.saida);
    const xAlvo = -corrido;
    COND.sobe = 0;
    // a faixa segue a rolagem por dois amortecimentos em série: começa e termina macia, sem tranco
    const k = 1 - Math.exp(-dt * AJUSTE.conducao.maciez);
    if (!COND.iniciado) { AMORT.xa = AMORT.xb = xAlvo; COND.iniciado = true; }
    AMORT.xa += (xAlvo - AMORT.xa) * k; AMORT.xb += (AMORT.xa - AMORT.xb) * k;
    COND.x = AMORT.xb;
    // o trilho: entra com a página, fica preso, sobe na saída e depois segue a página
    const base = r.top > 0 ? r.top : Math.min(0, r.bottom - innerHeight);
    yTrilho = base + COND.sobe;
    condNaTela = r.top < innerHeight && r.bottom > 0;
    // no fim da faixa a brasa avança para a direita e termina de revelar a última etapa (no celular ela não cabe à esquerda da brasa)
    const fimF = suave(clamp01((corrido - (COND.percurso - larguraTela() * 0.6)) / (larguraTela() * 0.6)));
    const alvoF = COND.frenteX + Math.max(0, larguraTela() * 0.94 - COND.frenteX) * fimF - COND.x;
    COND.F = COND.F < -1e3 ? alvoF : COND.F + (alvoF - COND.F) * (1 - Math.exp(-dt * AJUSTE.conducao.inercia));
  }
  atualizaCursor();

  // --- frase do propósito ---
  // computador: sobe com a página (a entrada da versão 1) e revela entre 98% e 50% da altura da tela, abaixo do
  // prédio; o prédio vira real junto com ela. Celular: fica no centro enquanto a frente passa, com o fundo escurecido.
  const rTitulo = TITULO_PROP ? TITULO_PROP.getBoundingClientRect() : null;
  const pFrase = rTitulo ? (innerHeight * AJUSTE.proposito.inicio - rTitulo.top) / (innerHeight * (AJUSTE.proposito.inicio - AJUSTE.proposito.fim)) : 0;
  SAIDA.uniforms.uFoco.value = CELULAR ? suave(prog(pProp, 0.02, 0.18)) * (1 - suave(prog(pProp, 0.7, 0.95))) * (1 - m1) : 0;

  // --- prédio ---
  if (!PRED.pronto) { naTrilha(CELULAR ? CAM_PRED_CEL : CAM_PRED, 0, PRED.camera.position, PRED.alvo); PRED.camera.lookAt(PRED.alvo); }
  else {
    const ti = tCarga < 0 ? 0 : t - tCarga;
    const fim = AJUSTE.predio.fim;
    const desenho = suave(clamp01(ti / 3.2)) * (fim + 6);
    const frenteIntro = lerp(-6, AJUSTE.predio.inicio, suave(clamp01((ti - 1.4) / 2.4)));
    // celular: a frente atravessa tudo com a rolagem da seção. Computador: o prédio vira real junto com a frase (as duas
    // frentes andam da esquerda para a direita ao mesmo tempo) e depois o resto da rua
    const frenteRolagem = CELULAR ? lerp(AJUSTE.predio.inicio, fim + 46, suave(prog(pProp, 0.08, 0.78)))
      : lerp(AJUSTE.predio.inicio, fim, suave(prog(pFrase, 0.05, 0.8))) + 46 * suave(prog(pFrase, 0.75, 1.2));
    const frente = naCta ? 1e4 : (ti < 3.8 ? frenteIntro : Math.max(frenteIntro, frenteRolagem));   // na chamada final, tudo é real
    // o desenho acompanha a frente: o chão real nunca é cortado pelo fim do desenho, só pelo fim orgânico do lote
    PRED.U.uDraw.value = naCta ? 1e4 : Math.max(desenho, frente + 6);
    PRED.U.uFront.value = frente;
    if (Math.abs(frente - ultimaFrente) > 0.01) { PRED.sombraPendente = 2; ultimaFrente = frente; }
    PRED.terreno.material.uniforms.uRaio.value = naCta ? 330 : suave(clamp01(ti / 4.0)) * 70 + suave(prog(pAbertura, 0.1, 1)) * 260;
    PRED.terreno.material.uniforms.uForca.value = naCta ? 0.45 : 1;                 // no céu da chamada final, os morros só de leve
    let desl = 0;
    if (naCta) desl = naTrilha(CELULAR ? CAM_CTA_CEL : CAM_CTA, amortece('pCta', pFim, dt), PRED.camera.position, PRED.alvo);
    else {
      naTrilha(CELULAR ? CAM_PRED_CEL : CAM_PRED, amortece('pAb', pAbertura, dt), PRED.camera.position, PRED.alvo);
      // no computador, a imagem sobe aos poucos quando a frase do propósito vai entrar (e não logo ao sair da abertura)
      if (!CELULAR) desl = -AJUSTE.proposito.subida * amortece('subida', suave(prog(pFrase, -0.45, 0.35)), dt, 4);
    }
    PRED.camera.position.x += Math.sin(t * 0.12) * 0.8 + mouseSuave.x * 2.6;
    PRED.camera.position.y += -mouseSuave.y * (naCta ? 0.6 : 1.4);
    if (cenaVisivel === 'pred') orbita(PRED.camera, PRED.alvo, ARRASTO.yaw, ARRASTO.pitch);
    PRED.camera.lookAt(PRED.alvo);
    // versões de teste da abertura: o prédio sai do centro (como nos frames do Figma) e volta ao centro ao rolar
    const kH = naCta ? 0 : 1 - suave(clamp01(scrollY / (innerHeight * 0.85)));
    const hx = HERO_DESL[0] * kH, hy = HERO_DESL[1] * kH;
    const ox = -hx * TELA.w, oy = -desl * TELA.h - hy * TELA.h;
    if (Math.abs(ox) > 0.3 || Math.abs(oy) > 0.3) PRED.camera.setViewOffset(TELA.w, TELA.h, ox, oy, TELA.w, TELA.h);   // oy positivo: o prédio sobe na imagem
    else if (PRED.camera.view && PRED.camera.view.enabled) PRED.camera.clearViewOffset();
    if (LOGO3D) LOGO3D.quadro(t, PRED.camera);
    const mostrarCotas = false;   // as cotas do prédio saíram (pedido do João, 02/12/2026)
    svgCotas.classList.toggle('on', mostrarCotas);
    if (mostrarCotas || svgCotas.classList.contains('on')) desenhaCotas(PRED.camera);
    if (cenaVisivel === 'pred') PRED.rastro.atualiza(renderer, t);
  }

  // --- símbolo ---
  if (SIMB.grupo) {
    const p = pTrab, ext = 3.1;
    const [direita, fA, fB] = SIMB.formas;
    // entrada: quando a passagem revela a cena, a forma da direita começa a se desenhar sozinha e a câmera se aproxima
    // devagar, girando de leve (acompanha a entrada do texto, antes de qualquer rolagem); se voltar ao prédio, recomeça
    if (m1 > 0.3 || cenaVisivel === 'simb') { if (SIMB.tEntrada < 0) SIMB.tEntrada = t; } else if (m1 < 0.05) SIMB.tEntrada = -1;
    const ent = SIMB.tEntrada < 0 ? 0 : suave(clamp01((t - SIMB.tEntrada) / AJUSTE.simbolo.entrada));
    // o projeto da forma da direita começa bem desmontado e se constrói enquanto o texto de abertura passa (até o ponto
    // em que ele estava pronto antes), e termina de se desenhar logo depois
    const constroi = Math.max(suave(introSec3), ent * 0.12);
    direita.U.uDraw.value = 0.1 + constroi * 1.74 + suave(prog(p, 0.04, 0.18)) * (ext - 1.84);
    // computador: as revelações seguem a rolagem da seção (o texto fica ao lado do símbolo). Celular: o texto ocupa a
    // largura toda, então cada revelação acontece no vão entre dois blocos de texto, com o símbolo à vista
    const fr1 = CELULAR ? vaos[0] : suave(prog(p, 0.16, 0.38));
    const de2 = CELULAR ? vaos[1] : suave(prog(p, 0.52, 0.66));
    const fr2 = CELULAR ? vaos[2] : suave(prog(p, 0.66, 0.86));
    direita.U.uFront.value = fr1 * (ext + 0.3) - 0.3;
    const desenhoAB = de2 * (ext + 0.3) - 0.3;
    const frenteAB = fr2 * (ext + 0.3) - 0.3;
    for (const f of [fA, fB]) { f.U.uDraw.value = desenhoAB; f.U.uFront.value = frenteAB; f.todos.forEach((o) => { o.visible = desenhoAB > -0.29; }); }
    SIMB.terreno.material.uniforms.uRaio.value = 2.5 + suave(prog(p, 0.0, 0.92)) * 30;
    naTrilha(CAM_SIMB, p, SIMB.camera.position, SIMB.alvo);
    SIMB.camera.position.sub(SIMB.alvo).multiplyScalar((SIMB.camera.aspect < 1 ? 1.7 : 1) * (1 + 0.14 * (1 - ent))).add(SIMB.alvo);
    SIMB.camera.position.x += mouseSuave.x * 0.12; SIMB.camera.position.y -= mouseSuave.y * 0.08;
    // como conduzimos: a câmera anda de lado com a rolagem horizontal (o logo, a poeira e os morros andam mais devagar
    // que o texto, cada um conforme a distância: é isso que dá a dimensão)
    // como conduzimos: quem se move é a câmera. Ela vira para a direita e dá um passo de lado, como quem procura o que
    // está ao lado (o logo sai do quadro cedo, sem se mexer); depois segue andando devagar, e o fundo passa conforme a
    // distância. Tudo com começo e fim macios.
    const tc = amortece('pCond', pCond, dt, 4);
    // a virada: um movimento só, cuja velocidade cresce macia, passa do pico e vai baixando devagar (sem parar de
    // repente); por baixo dela, o andar lento continua o tempo todo
    const sv = COND.sec ? Math.max(0, -COND.x) / (larguraTela() * AJUSTE.conducao.virada) : 0;
    const vira = 1 - (1 + sv) * Math.exp(-sv);
    if (tc > 0.0005 || vira > 0.0005) {
      _ld.subVectors(SIMB.alvo, SIMB.camera.position).applyAxisAngle(CIMA, -vira * AJUSTE.conducao.giro);
      SIMB.alvo.copy(SIMB.camera.position).add(_ld);
      _ld2.copy(_ld).normalize().cross(CIMA).normalize();
      const a = 0.18, xx = Math.min(1, tc / a), anda = (tc < a ? a * (xx * xx * xx - xx * xx * xx * xx / 2) : tc - a / 2) / (1 - a / 2);
      const d = anda * AJUSTE.conducao.camera + vira * AJUSTE.conducao.passo;
      SIMB.camera.position.addScaledVector(_ld2, d); SIMB.alvo.addScaledVector(_ld2, d);
      SIMB.camera.position.y += tc * 0.5;
    }
    SIMB.camera.lookAt(SIMB.alvo);
    // o logo gira no próprio ritmo: de lado no começo, de frente no meio, inclinando para a câmera que sobe
    const g = SIMB.grupo;
    // no fim da seção o logo inclina de leve para a câmera (num sentido só) e uma faixa de luz quente atravessa a face
    // uma vez, como a luz de estúdio correndo pela placa: é o momento em que o brilho do dourado aparece
    const reflexo = suave(prog(p, 0.84, 1.0));
    VARRE.value = p > 0.85 && p < 0.985 ? lerp(-1.9, 1.9, suave(prog(p, 0.86, 0.975))) : -10;
    // o giro acompanha a rolagem desde a entrada do texto (um pouco mais no começo, sem exagero)
    const giro = 0.45 * suave(prog(p, 0.0, 0.24)) + 0.55 * suave(prog(p, 0.0, 0.7));
    g.rotation.y = -0.5 - 0.28 * (1 - ent) + giro * 0.75 + reflexo * 0.06 + Math.sin(t * 0.22) * 0.08 + mouseSuave.x * 0.3 + (cenaVisivel === 'simb' ? ARRASTO.yaw : 0);
    g.rotation.x = -0.05 - suave(prog(p, 0.45, 1.0)) * 0.42 - reflexo * AJUSTE.simbolo.reflexo + Math.sin(t * 0.19) * 0.03 + mouseSuave.y * 0.15 + (cenaVisivel === 'simb' ? ARRASTO.pitch : 0);
    g.rotation.z = Math.sin(p * Math.PI) * 0.05;
    g.position.set(0, Math.sin(t * 0.55) * 0.03, 0);
    g.updateMatrixWorld();
    if (cenaVisivel === 'simb') SIMB.rastro.atualiza(renderer, t);
    desenhaGuias();
  }

  // --- títulos em tinta dourada ---
  for (const tx of OVERLAY.textos) {
    if (tx.modo === 'carga') tx.p = tCarga < 0 ? 0 : suave(clamp01((t - tCarga - tx.atraso) / 2.2));
    else if (tx.modo === 'proposito') tx.p = CELULAR ? suave(prog(pProp, 0.1, 0.62)) : suave(clamp01(pFrase));
    else if (tx.modo === 'conducao') tx.p = pTituloConducao(tx);
    else if (tx.modo === 'logo') { /* o nome grande: andamento já calculado no começo do quadro */ }
    else { const r = tx.el.getBoundingClientRect(); tx.p = suave(clamp01((innerHeight * 0.92 - r.top) / (innerHeight * 0.6))); }
    tx.atualiza();
  }
  let condEscritas = null;
  if (COND.fio) {
    const U = COND.fio.U, n = COND.nos.length;
    U.uX0.value = COND.x; U.uS0.value = COND.s0; U.uS1.value = COND.s1; U.uF.value = COND.F; U.uN.value = n;
    condEscritas = [];
    for (let i = 0; i < n; i++) {
      U.uNos.value[i] = COND.nos[i];
      const aceso = COND.F > COND.nos[i];
      if (aceso && COND.ativ[i] < 0) { COND.ativ[i] = t; condEscritas.push([i, true]); }
      else if (!aceso && COND.ativ[i] >= 0 && COND.F < COND.nos[i] - 60) { COND.ativ[i] = -1; condEscritas.push([i, false]); }
      U.uAtiv.value[i] = COND.ativ[i];
    }
    COND.fio.atualiza(condNaTela, yTrilho + COND.fioY);
  }
  OPAC_COND.value = 1 - suave(prog(m2, 0.3, 0.62));
  OVERLAY.temBrasa = OVERLAY.textos.some((tx) => tx.quadBrasa.visible) || !!(COND.fio && COND.fio.quadBrasa.visible);
  // escritas na página por último (depois de todas as leituras do quadro)
  progressoBarra.style.transform = `scaleX(${(scrollY / Math.max(1, maxRol)).toFixed(4)})`;
  if (COND.sec && condNaTela) {
    COND.faixa.style.transform = `translate3d(${COND.x.toFixed(1)}px, 0, 0)`;
    COND.trilho.style.opacity = OPAC_COND.value.toFixed(3);
    COND.nums.forEach((nEl, i) => { nEl.style.transform = `translate3d(${(-(COND.x + COND.nos[i] - COND.frenteX) * AJUSTE.conducao.numeros).toFixed(1)}px, 0, 0)`; });
    COND.cab.classList.toggle('visivel', COND.s0 + COND.x < larguraTela() * 0.86);
    if (condEscritas) for (const [i, on] of condEscritas) COND.etapas[i].classList.toggle('visivel', on);
  }
  if (FRASE && CELULAR) FRASE.style.transform = `translate3d(0, ${lerp(5, -5, pProp).toFixed(2)}vh, 0)`;
  renderiza();
  requestAnimationFrame(quadro);
}

// ---------------------------------------------------------------------------------------------------------------------
// 12. Início: tamanho da tela, símbolo, modelo e fontes em paralelo; os shaders compilam sem travar; um quadro de
//     aquecimento de cada cena; depois a abertura começa (o prédio se desenha e a frente acende o real)
// ---------------------------------------------------------------------------------------------------------------------
const CARGA = { alvo: 0, mostrado: 0 };
function progressoCarga(v) { CARGA.alvo = Math.max(CARGA.alvo, clamp01(v)); }
(function animaCarga() {
  CARGA.mostrado += (CARGA.alvo - CARGA.mostrado) * 0.12;
  const el = document.getElementById('carregando');
  if (el) {
    el.style.setProperty('--p', CARGA.mostrado.toFixed(4));
    const n = document.getElementById('carga-num'); if (n) n.textContent = String(Math.round(CARGA.mostrado * 100)).padStart(2, '0');
  }
  if (!el || !el.classList.contains('fora')) requestAnimationFrame(animaCarga);
})();
function redimensiona() {
  const w = TELA.w = larguraTela(), h = TELA.h = canvas.clientHeight || innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, AJUSTE.qualidade.dprTela));
  renderer.setSize(w, h, false);
  dimensionaImagem();
  // ?fov=48 na URL abre a lente (só para gerar imagens de estudo maiores que a tela, com a mesma escala do site)
  const fovEstudo = +new URLSearchParams(location.search).get('fov') || 0;
  for (const c of [PRED.camera, SIMB.camera]) { c.aspect = w / h; c.fov = fovEstudo || (w / h < 1 ? 42 : 30); c.updateProjectionMatrix(); }   // em pé: lente um pouco mais aberta
  Object.assign(OVERLAY.camera, { left: 0, right: w, top: h, bottom: 0 }); OVERLAY.camera.updateProjectionMatrix();
  for (const f of [PRED.fundo, SIMB.fundo]) f.material.uniforms.uAsp.value = w / h;
  MISTURA.uniforms.uAsp.value = w / h;
  svgCotas.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svgGuias.setAttribute('viewBox', `0 0 ${w} ${h}`);
  medeConducao();
  OVERLAY.textos.forEach((t) => t.desenha());
  if (LOGO3D) LOGO3D.posto = false;                             // o nome da cena se reposiciona na tela nova
}
let esperaRedim = 0;
const pedeRedim = () => {
  if (larguraTela() === TELA.w && Math.abs((canvas.clientHeight || innerHeight) - TELA.h) < 1) return;   // a barra do celular: nada a refazer
  clearTimeout(esperaRedim); esperaRedim = setTimeout(redimensiona, 120);
};
addEventListener('resize', pedeRedim);
// a barra de rolagem pode aparecer ou sumir sem a janela mudar de tamanho: o canvas avisa quando a largura dele muda
if ('ResizeObserver' in window) new ResizeObserver(pedeRedim).observe(canvas);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// aquece uma cena: tudo visível, compila em paralelo, sobe as texturas e desenha um quadro fora da tela
async function aquece(c) {
  const escondidos = [];
  c.cena.traverse((o) => { if (!o.visible) { escondidos.push(o); o.visible = true; } });
  try { await Promise.race([renderer.compileAsync(c.cena, c.camera), espera(8000)]); } catch (e) { renderer.compile(c.cena, c.camera); }
  renderer.shadowMap.needsUpdate = true;                       // a sombra também compila aqui (e não no meio da abertura)
  renderer.setRenderTarget(rtB); renderer.render(c.cena, c.camera); renderer.setRenderTarget(null);
  escondidos.forEach((o) => { o.visible = false; });
}
async function inicia() {
  progressoCarga(0.04);
  const pm = new THREE.PMREMGenerator(renderer);
  PRED.cena.environment = ambienteNoite(pm);
  PRED.cena.environmentIntensity = 0.9;
  SIMB.cena.environment = estudio(pm);
  SIMB.cena.environmentIntensity = 1.35;
  pm.dispose();
  redimensiona();
  montaSimbolo();
  PRED.rastro.limpa(renderer); SIMB.rastro.limpa(renderer);
  requestAnimationFrame(quadro);
  const fontes = (async () => { try { await document.fonts.load('400 40px Halogen'); await document.fonts.ready; } catch (e) { /* segue com a fonte de reserva */ } })();
  const [dados] = await Promise.all([baixaPacote(new URL('modelos/predio-web.json', import.meta.url).href, (f) => progressoCarga(0.06 + f * 0.6)), fontes]);
  progressoCarga(0.7);
  montaPredio(dados);
  progressoCarga(0.76);
  medeConducao();                                              // com as fontes certas, as medidas da faixa são as finais
  for (const el of document.querySelectorAll('.ouro')) OVERLAY.textos.push(new TextoOuro(el));
  for (const el of document.querySelectorAll('.ouro-logo')) OVERLAY.textos.push(new LogoOuro(el));   // o nome grande (versões C e D)
  const el3d = document.querySelector('.marca-3d'); if (el3d) LOGO3D = new LogoCena(el3d);              // o nome na cena (versão E)
  if (COND.sec) COND.fio = new FioConducao();
  document.documentElement.classList.add('ouro-pronto');
  // os títulos também compilam aqui (e não no meio da abertura)
  const sobrepostos = [...OVERLAY.textos, ...(COND.fio ? [COND.fio] : [])];
  for (const tx of sobrepostos) { tx.quad.visible = tx.quadBrasa.visible = true; }
  renderer.compile(OVERLAY.cena, OVERLAY.camera); renderer.compile(OVERLAY.brasa, OVERLAY.camera);
  for (const tx of sobrepostos) { tx.quad.visible = tx.quadBrasa.visible = false; }
  PRED.U.uDraw.value = 1e4; PRED.U.uFront.value = 1e4;              // tudo à mostra só para compilar e aquecer
  await aquece(PRED); progressoCarga(0.88);
  await aquece(SIMB); progressoCarga(0.97);
  PRED.U.uDraw.value = -1; PRED.U.uFront.value = -1;
  PRED.sombraPendente = 2;
  progressoCarga(1);
  await espera(380);
  document.getElementById('carregando').classList.add('fora');
  tCarga = relogio.elapsedTime;
}
inicia();
