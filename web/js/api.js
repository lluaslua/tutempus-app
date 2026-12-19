const base = (window.TUTEMPUS_API || '') + '/api';
// No app desktop (Tauri) as chamadas saem pelo Rust, que só fala com o servidor do Tu Tempus
// (e não segue redirecionamento: nada de a resposta mandar o pedido para outro endereço).
// No navegador é o fetch de sempre.
const noApp = !!window.__TAURI__?.core;
const buscar = noApp
  ? (url, init = {}) => window.__TAURI__.http.fetch(url, { ...init, maxRedirections: 0 })
  : (...a) => fetch(...a);
const CHAVE = 'tutempus.token';

// No app, o login "lembrado" fica no Gerenciador de Credenciais do Windows (comandos do Rust),
// não em arquivo na pasta do app. No navegador, no localStorage.
const cofre = noApp
  ? {
    ler: () => window.__TAURI__.core.invoke('token_ler'),
    gravar: (t) => window.__TAURI__.core.invoke('token_gravar', { token: t }),
  }
  : null;

// "Lembrar de mim" marcado: o login fica guardado. Desmarcado: só até fechar a janela.
let token = sessionStorage.getItem(CHAVE) || (cofre ? '' : localStorage.getItem(CHAVE)) || '';
let aoPerderSessao = () => {};

// Últimas respostas de GET, para as telas aparecerem na hora e se atualizarem em seguida.
const vistos = new Map();
/** Última resposta guardada de uma rota GET: { dados, em } ou undefined. */
export const visto = (rota) => vistos.get(rota);

export const logado = () => !!token;
export const quandoPerderSessao = (f) => { aoPerderSessao = f; };

/** No app, busca o login guardado no cofre. Chame uma vez antes de olhar `logado()`. */
export async function carregarSessao() {
  if (!cofre) return;
  if (!token) token = (await cofre.ler().catch(() => null)) || '';
  // Versões antigas deixavam o token em texto no localStorage: passa para o cofre e apaga de lá.
  const velho = localStorage.getItem(CHAVE);
  if (velho) {
    localStorage.removeItem(CHAVE);
    if (!token) {
      token = velho;
      await cofre.gravar(velho).catch(() => {});
    }
  }
}

async function guardar(t, lembrar = true) {
  token = t;
  vistos.clear();
  localStorage.removeItem(CHAVE);
  sessionStorage.removeItem(CHAVE);
  if (cofre) {
    await cofre.gravar(t && lembrar ? t : null).catch(() => {});
    if (t && !lembrar) sessionStorage.setItem(CHAVE, t);
  } else if (t) {
    (lembrar ? localStorage : sessionStorage).setItem(CHAVE, t);
  }
}

export async function pedir(metodo, rota, corpo) {
  let res;
  try {
    res = await buscar(base + rota, {
      method: metodo,
      headers: {
        ...(token && { Authorization: 'Bearer ' + token }),
        ...(corpo !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    throw new Error('Não consegui falar com o servidor. Confira a sua internet.');
  }
  const texto = await res.text();
  let dados = null;
  try { dados = texto ? JSON.parse(texto) : null; } catch { /* resposta sem JSON */ }
  if (res.status === 401) {
    guardar('');
    aoPerderSessao();
  }
  if (res.status === 429) throw new Error('Muitas tentativas seguidas. Espere um pouco.');
  if (!res.ok) throw new Error(dados?.erro || `Erro ${res.status}`);
  if (metodo === 'GET') vistos.set(rota, { dados, em: Date.now() });
  return dados;
}

export async function entrar(login, senha, lembrar) {
  await guardar((await pedir('POST', '/auth/entrar', { login, senha })).token, lembrar);
}

// Verificação de e-mail no cadastro: o servidor manda um código de 6 dígitos (POST /auth/codigo)
// e o cadastro (POST /auth/registrar) só vale com esse código. Em false, a tela do código
// vira uma prévia: nada é enviado e o servidor vai recusar o cadastro.
export const VERIFICACAO_REAL = true;

export async function enviarCodigo(email) {
  if (!VERIFICACAO_REAL) return;
  await pedir('POST', '/auth/codigo', { email });
}

export async function registrar(dados) {
  await guardar((await pedir('POST', '/auth/registrar', dados)).token);
}

export async function sair() {
  await pedir('POST', '/auth/sair').catch(() => {});
  await guardar('');
}

// Esqueci a senha: e-mail -> código -> senha nova.
export const recuperarSenha = (email) => pedir('POST', '/auth/recuperar', { email });
export const conferirRecuperacao = (email, codigo) => pedir('POST', '/auth/recuperar/conferir', { email, codigo });
export const redefinirSenha = (email, codigo, senha) => pedir('POST', '/auth/redefinir', { email, codigo, senha });
