const base = (window.TUTEMPUS_API || '') + '/api';
// No app desktop (Tauri) as chamadas saem pelo Rust, que só fala com o servidor do Tu Tempus.
// No navegador é o fetch de sempre.
const buscar = (...a) => (window.__TAURI__?.http?.fetch ?? fetch)(...a);
const CHAVE = 'tutempus.token';

// "Lembrar de mim" marcado: o login fica no localStorage. Desmarcado: só até fechar a janela.
let token = localStorage.getItem(CHAVE) || sessionStorage.getItem(CHAVE) || '';
let aoPerderSessao = () => {};

export const logado = () => !!token;
export const quandoPerderSessao = (f) => { aoPerderSessao = f; };

function guardar(t, lembrar = true) {
  token = t;
  localStorage.removeItem(CHAVE);
  sessionStorage.removeItem(CHAVE);
  if (t) (lembrar ? localStorage : sessionStorage).setItem(CHAVE, t);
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
  return dados;
}

export async function entrar(login, senha, lembrar) {
  guardar((await pedir('POST', '/auth/entrar', { login, senha })).token, lembrar);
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
  guardar((await pedir('POST', '/auth/registrar', dados)).token);
}

export async function sair() {
  await pedir('POST', '/auth/sair').catch(() => {});
  guardar('');
}

// Esqueci a senha: e-mail -> código -> senha nova.
export const recuperarSenha = (email) => pedir('POST', '/auth/recuperar', { email });
export const conferirRecuperacao = (email, codigo) => pedir('POST', '/auth/recuperar/conferir', { email, codigo });
export const redefinirSenha = (email, codigo, senha) => pedir('POST', '/auth/redefinir', { email, codigo, senha });
