// ============================================================
// Skill validar_regras (Code Tool do n8n)
// Confere se o anúncio respeita as regras do marketplace.
// Fonte das regras: regras-marketplaces.md. Mudou lá, muda aqui.
// Entrada (JSON): { marketplace, titulo, bullets, descricao, termos_pesquisa }
//   termos_pesquisa: só Amazon (campo escondido do Seller Central). No Mercado Livre vai vazio.
// Saída (texto JSON): { aprovado, violacoes, caracteres_titulo, limite_titulo,
//                       bytes_termos_pesquisa, limite_termos_pesquisa }
// Versão 14/12: inclui as regras dos termos de pesquisa da Amazon.
// ============================================================

// 1. Lê a entrada. O agente pode mandar objeto ou texto JSON.
const entrada = typeof query === 'string' ? JSON.parse(query) : query;
// Aceita "mercado livre", " Amazon " e afins: tira espaços e acerta maiúsculas.
const mkBruto = String(entrada.marketplace || '').trim().toLowerCase().replace(/\s+/g, ' ');
const marketplace = mkBruto === 'mercado livre' || mkBruto === 'mercadolivre' ? 'Mercado Livre' : mkBruto === 'amazon' ? 'Amazon' : String(entrada.marketplace || '').trim();
const titulo = String(entrada.titulo || '').trim();
const descricao = String(entrada.descricao || '').trim();
const termos = String(entrada.termos_pesquisa || '').trim();
let bullets = entrada.bullets || [];
if (typeof bullets === 'string') bullets = bullets.split('\n');
bullets = bullets.map(b => String(b).replace(/^[-•*]\s*/, '').trim()).filter(b => b);

// 2. Regras por marketplace.
// limiteTermos: 0 quer dizer que o marketplace não tem o campo de termos de pesquisa.
const REGRAS = {
  'Mercado Livre': { limite: 60, minBullets: 0, maxBullets: 0, limiteTermos: 0,   outroMarketplace: ['amazon'] },
  'Amazon':        { limite: 75, minBullets: 3, maxBullets: 5, limiteTermos: 250, outroMarketplace: ['mercado livre', 'mercadolivre'] },
};
const TERMOS_PROIBIDOS = [
  'frete gratis', 'promocao', 'oferta', 'imperdivel', 'melhor preco', '% off', 'nº 1', 'n 1', 'numero 1',
  'best seller', 'garantido', 'ultimas unidades', 'so hoje', 'corra', 'acaba logo',
  'barato', 'top', 'otima qualidade', 'incrivel', 'perfeito',
];
const STOPWORDS = ['de', 'da', 'do', 'das', 'dos', 'e', 'com', 'para', 'em', 'a', 'o', 'as', 'os', 'p', 'c'];

// 3. Funções de apoio.
// Tira acentos e deixa minúsculo, para "Promoção" e "promocao" contarem igual.
const normalizar = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Conta caracteres de verdade (emoji conta como 1).
const contar = s => Array.from(s).length;
// Conta bytes em UTF-8, como a Amazon conta os termos de pesquisa.
// Letra sem acento: 1 byte. Letra com acento ou ç: 2 bytes. Emoji: 4 bytes.
const contarBytes = s => {
  let bytes = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    bytes += c <= 0x7f ? 1 : c <= 0x7ff ? 2 : c <= 0xffff ? 3 : 4;
  }
  return bytes;
};
// Procura o termo como palavra inteira, não como pedaço de palavra ("top" não pega "topo").
const temTermo = (texto, termo) => {
  const t = termo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${t}($|[^a-z0-9])`).test(texto);
};
// Palavras de um texto, sem acento e sem palavras de ligação.
const palavrasDe = s => normalizar(s).split(/[^a-z0-9]+/).filter(p => p.length >= 2 && !STOPWORDS.includes(p));

const violacoes = [];
const regra = REGRAS[marketplace];

if (!regra) {
  return JSON.stringify({
    aprovado: false,
    violacoes: [`Marketplace "${marketplace}" não atendido. Use "Mercado Livre" ou "Amazon".`],
    caracteres_titulo: contar(titulo),
    limite_titulo: null,
    bytes_termos_pesquisa: contarBytes(termos),
    limite_termos_pesquisa: null,
  });
}

// 4. Título: tamanho, símbolos e caixa alta.
const caracteres = contar(titulo);
if (!titulo) violacoes.push('Título vazio.');
if (caracteres > regra.limite) violacoes.push(`Título com ${caracteres} caracteres. Limite: ${regra.limite}.`);

const simbolos = titulo.match(/[~!*$?_{}#<>|;^]/g);
if (simbolos) violacoes.push(`Título com símbolo proibido: ${[...new Set(simbolos)].join(' ')}`);

const letras = titulo.replace(/[^A-Za-zÀ-ÿ]/g, '');
if (letras.length > 5 && letras === letras.toUpperCase()) violacoes.push('Título inteiro em maiúsculas.');

// Palavra repetida no título (ignora palavras curtas e de ligação).
const palavrasTitulo = normalizar(titulo).split(/[^a-z0-9]+/).filter(p => p.length >= 3 && !STOPWORDS.includes(p));
const repetidas = palavrasTitulo.filter((p, i) => palavrasTitulo.indexOf(p) !== i);
if (repetidas.length) violacoes.push(`Palavra repetida no título: ${[...new Set(repetidas)].join(', ')}`);

// 5. Regras que valem para título, bullets, descrição e termos de pesquisa.
const partes = { 'no título': titulo, 'nos bullets': bullets.join('\n'), 'na descrição': descricao, 'nos termos de pesquisa': termos };
for (const [nome, texto] of Object.entries(partes)) {
  if (!texto) continue;
  const n = normalizar(texto);
  const achados = TERMOS_PROIBIDOS.filter(t => temTermo(n, t));
  if (achados.length) violacoes.push(`Termo proibido ${nome}: ${achados.join(', ')}`);
  const outro = regra.outroMarketplace.filter(t => temTermo(n, t));
  if (outro.length) violacoes.push(`Nome de outro marketplace ${nome}: ${outro.join(', ')}`);
  if (/\p{Extended_Pictographic}/u.test(texto)) violacoes.push(`Emoji ${nome}.`);
  if (/<[^>]+>/.test(texto)) violacoes.push(`Código HTML ${nome}.`);
  if (/(https?:\/\/|www\.|\.com\b|\.br\b)/i.test(texto)) violacoes.push(`Link ${nome}.`);
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(texto)) violacoes.push(`E-mail ${nome}.`);
  // Telefone: 8 ou 9 dígitos isolados (medidas como "190 ml" e códigos EAN de 13 dígitos não entram).
  if (/(?<!\d)\d{4,5}[-\s]?\d{4}(?!\d)/.test(texto)) violacoes.push(`Possível telefone ${nome}.`);
  if (/R\$\s?\d/.test(texto)) violacoes.push(`Preço ${nome}.`);
}

// 6. Bullets por marketplace.
if (regra.maxBullets === 0 && bullets.length > 0) {
  violacoes.push(`${marketplace} não usa bullets. Deixe o campo vazio.`);
}
if (regra.maxBullets > 0) {
  if (bullets.length < regra.minBullets || bullets.length > regra.maxBullets) {
    violacoes.push(`São ${bullets.length} bullets. O certo é de ${regra.minBullets} a ${regra.maxBullets}.`);
  }
  bullets.forEach((b, i) => {
    const c = contar(b);
    if (c < 10 || c > 255) violacoes.push(`Bullet ${i + 1} com ${c} caracteres. O certo é de 10 a 255.`);
  });
}

// 7. Descrição.
if (!descricao) violacoes.push('Descrição vazia.');

// 8. Termos de pesquisa (campo escondido da Amazon).
const bytesTermos = contarBytes(termos);
if (regra.limiteTermos === 0) {
  // Mercado Livre não tem esse campo.
  if (termos) violacoes.push(`${marketplace} não usa termos de pesquisa. Deixe o campo vazio.`);
} else {
  if (!termos) {
    violacoes.push('Termos de pesquisa vazios.');
  } else {
    if (bytesTermos > regra.limiteTermos) {
      violacoes.push(`Termos de pesquisa com ${bytesTermos} bytes. Limite: ${regra.limiteTermos}. Letra com acento ou ç conta 2 bytes.`);
    }
    // Separar só com espaço: sem vírgula nem ponto e vírgula.
    if (/[,;]/.test(termos)) violacoes.push('Termos de pesquisa com vírgula ou ponto e vírgula. Separe as palavras só com espaço.');
    // Mesmos símbolos proibidos do título.
    const simbTermos = termos.match(/[~!*$?_{}#<>|^]/g);
    if (simbTermos) violacoes.push(`Termos de pesquisa com símbolo proibido: ${[...new Set(simbTermos)].join(' ')}`);
    // Palavra repetida dentro do próprio campo.
    const palTermos = palavrasDe(termos);
    const repTermos = [...new Set(palTermos.filter((p, i) => palTermos.indexOf(p) !== i))];
    if (repTermos.length) violacoes.push(`Palavra repetida nos termos de pesquisa: ${repTermos.join(', ')}`);
    // Palavra que já está no título ou nos bullets: a Amazon já lê esses campos, repetir só gasta bytes.
    const visiveis = new Set(palavrasDe([titulo, ...bullets].join(' ')));
    const jaVisiveis = [...new Set(palTermos.filter(p => visiveis.has(p)))];
    if (jaVisiveis.length) violacoes.push(`Palavra dos termos de pesquisa que já está no título ou nos bullets: ${jaVisiveis.join(', ')}`);
  }
}

// Observação: "marca concorrente" não é checada aqui, porque depende de uma lista de marcas.
// Essa regra fica no prompt e na revisão humana.

return JSON.stringify({
  aprovado: violacoes.length === 0,
  violacoes,
  caracteres_titulo: caracteres,
  limite_titulo: regra.limite,
  bytes_termos_pesquisa: bytesTermos,
  limite_termos_pesquisa: regra.limiteTermos || null,
});
