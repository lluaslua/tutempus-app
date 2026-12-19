// Moldura do app: estado compartilhado, navegação por #hash e o relógio.
import * as api from './api.js';
import { esc, icone, avisar, esqueletoApp } from './ui.js';
import { face } from './avatar.js';
import { relogio, MIN } from './stats.js';
import { telaEntrar } from './telas/entrar.js';
import { telaPainel } from './telas/painel.js';
import { telaSala } from './telas/sala.js';
import { telaAmigos } from './telas/amigos.js';
import { telaPlano } from './telas/plano.js';
import { telaRelatorios } from './telas/relatorios.js';
import { telaPerfil } from './telas/perfil.js';
import { aplicarTema, temaSalvo, TEMAS } from './tema.js';
import { abrirConfiguracoes } from './configuracoes.js';
import { iniciarAtualizacoes } from './atualizacao.js';

export const fusoLocal = () => -new Date().getTimezoneOffset();

export const app = {
  eu: null,
  sessao: null,
  historico: [],
  /** relógio do servidor menos o do navegador */
  desvio: 0,
  agora: () => Date.now() + app.desvio,
  /** estudo de hoje, contando o que correu desde a última resposta do servidor */
  estudadoHoje() {
    const s = app.sessao;
    return s.estudado_hoje_ms + (s.tipo === 'estudo' ? Math.max(0, app.agora() - s.agora) : 0);
  },
  async recarregarEu() {
    app.eu = await api.pedir('GET', '/eu');
    if (app.eu.fuso_min !== fusoLocal()) {
      // Sem esperar: não precisa segurar a tela por causa disso.
      api.pedir('PATCH', '/eu', { fuso_min: fusoLocal() }).catch(() => {});
      app.eu.fuso_min = fusoLocal();
    }
  },
  async recarregarSessao() {
    receberSessao(await api.pedir('GET', '/sessao'));
  },
  async agir(corpo) {
    try {
      receberSessao(await api.pedir('POST', '/sessao', corpo));
    } catch (e) {
      avisar(e.message, true);
    }
  },
  render: () => desenhar(),
  configuracoes: () => abrirConfiguracoes(sair),
};

const ROTAS = {
  painel: { nome: 'Painel', icone: 'painel', tela: telaPainel },
  sala: { nome: 'Sala de estudos', icone: 'sala', tela: telaSala },
  amigos: { nome: 'Amigos', icone: 'amigos', tela: telaAmigos },
  plano: { nome: 'Plano de estudo', icone: 'plano', tela: telaPlano },
  relatorios: { nome: 'Relatórios', icone: 'relatorios', tela: telaRelatorios },
  perfil: { nome: 'Meu perfil', icone: 'perfil', tela: telaPerfil, foraDoMenu: true },
};

const raiz = document.getElementById('raiz');
let rota = 'painel';
let limparTela = null;
let chaveDaSessao = '';

function receberSessao(s) {
  app.desvio = s.agora - Date.now();
  app.sessao = s;
  const chave = [s.tipo, s.desde, s.materia_id, s.motivo, s.meta_ms, JSON.stringify(s.pomodoro && [s.pomodoro.fase, s.pomodoro.pendente])].join('|');
  if (chave !== chaveDaSessao) {
    chaveDaSessao = chave;
    atualizarHistorico();
  }
  atualizarSelo();
  tique();
}

let historicoEmCurso = null;
// Se já há um pedido em andamento, quem chama espera por ele em vez de repetir.
function atualizarHistorico() {
  historicoEmCurso ??= (async () => {
    try {
      app.historico = await api.pedir('GET', '/eu/historico');
    } catch { return; } finally { historicoEmCurso = null; }
    document.dispatchEvent(new CustomEvent('sessao'));
  })();
  return historicoEmCurso;
}

function atualizarSelo() {
  const selo = document.querySelector('[data-selo]');
  if (!selo) return;
  selo.textContent = app.sessao?.pedidos || '';
  selo.hidden = !app.sessao?.pedidos;
}

function lerHash() {
  const [nome, ...resto] = location.hash.replace(/^#\/?/, '').split('/');
  return { nome: ROTAS[nome] ? nome : 'painel', param: resto.join('/') };
}

function desenhar() {
  limparTela?.();
  limparTela = null;
  if (!api.logado() || !app.eu) {
    document.title = 'Tu Tempus';
    telaEntrar(raiz, iniciar);
    return;
  }
  const { nome, param } = lerHash();
  rota = nome;
  const r = ROTAS[nome];
  if (!raiz.querySelector('.app')) {
    raiz.innerHTML = `
      <div class="app">
        <aside class="lateral">
          <a class="marca" href="#/painel"><img src="assets/marca.svg" alt="" width="30" height="30"><span>Tu Tempus</span></a>
          <nav aria-label="Seções">
            ${Object.entries(ROTAS).filter(([, x]) => !x.foraDoMenu).map(([id, x]) => `
              <a href="#/${id}" data-rota="${id}" title="${x.nome}">${icone(x.icone)}<span>${x.nome}</span>
              ${id === 'amigos' ? '<b class="selo" data-selo hidden></b>' : ''}</a>`).join('')}
          </nav>
          <div class="rodape">
            <div class="mini">
              <span class="mini-estado"><i class="amostra" data-mini-cor></i><span data-mini-texto></span></span>
              <strong data-mini-tempo>00:00:00</strong>
              <span class="apoio">estudado hoje</span>
            </div>
            <div class="conta">
              <a href="#/perfil" title="Meu perfil"><span data-conta-rosto></span>
                <span class="conta-texto"><strong data-conta-nome></strong><small data-conta-email></small></span></a>
              <button class="conta-mais" data-menu aria-label="Menu da conta" aria-haspopup="menu" popovertarget="menu-da-conta">${icone('pontos')}</button>
            </div>
            <div class="menu" id="menu-da-conta" popover>
              <div class="menu-quem"><span data-menu-rosto></span>
                <span class="conta-texto"><strong data-menu-nome></strong><small data-menu-email></small></span></div>
              <hr>
              <button data-config>${icone('ajustes', 18)}<span>Configurações</span></button>
              <details><summary>${icone('contraste', 18)}<span>Tema</span>${icone('direita', 16)}</summary>
                ${TEMAS.map(([id, r]) => `<button class="menu-tema" data-tema-de="${id}">${r}</button>`).join('')}
              </details>
              <hr>
              <button data-sair>${icone('sair', 18)}<span>Sair</span></button>
            </div>
          </div>
        </aside>
        <main id="tela"></main>
      </div>`;
    const menu = raiz.querySelector('#menu-da-conta');
    menu.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.temaDe) aplicarTema(b.dataset.temaDe);
      menu.hidePopover();
      if (b.matches('[data-config]')) app.configuracoes();
      if (b.matches('[data-sair]')) sair();
      atualizarConta();
    });
  }
  atualizarConta();
  const perfilDeOutro = nome === 'perfil' && param && param !== app.eu.usuario;
  for (const a of raiz.querySelectorAll('[data-rota]')) {
    a.toggleAttribute('aria-current', a.dataset.rota === (perfilDeOutro ? 'amigos' : nome));
  }
  document.title = `${r.nome} · Tu Tempus`;
  const antiga = document.getElementById('tela');
  const tela = antiga.cloneNode(false);
  antiga.replaceWith(tela);
  limparTela = r.tela(tela, param) || null;
  atualizarSelo();
  tique();
}

async function sair() {
  await api.sair();
  esquecer();
}

function atualizarConta() {
  for (const onde of ['conta', 'menu']) {
    raiz.querySelector(`[data-${onde}-rosto]`).innerHTML = face(app.eu, 36);
    raiz.querySelector(`[data-${onde}-nome]`).textContent = app.eu.nome;
    raiz.querySelector(`[data-${onde}-email]`).textContent = app.eu.email;
  }
  for (const b of raiz.querySelectorAll('.menu-tema')) b.setAttribute('aria-pressed', b.dataset.temaDe === temaSalvo());
}

const ESTADOS = {
  estudo: ['Estudando', 'var(--verde)'],
  pausa_rapida: ['Pausa rápida', 'var(--amarelo)'],
  intervalo: ['Intervalo', 'var(--roxo)'],
  encerrado: ['Encerrado', 'var(--tenue)'],
};
export const estadoDe = (tipo) => ESTADOS[tipo] || ['Sem sessão', 'var(--tenue)'];

let ultimoPedidoPorVencimento = 0;
function tique() {
  const s = app.sessao;
  if (!s || !raiz.querySelector('.app')) return;
  const [texto, cor] = estadoDe(s.tipo);
  raiz.querySelector('[data-mini-texto]').textContent = texto;
  raiz.querySelector('[data-mini-cor]').style.background = cor;
  raiz.querySelector('[data-mini-tempo]').textContent = relogio(app.estudadoHoje());
  document.title = `${s.tipo === 'estudo' ? relogio(app.estudadoHoje()) : ROTAS[rota].nome} · Tu Tempus`;
  document.dispatchEvent(new CustomEvent('tique'));

  // Uma fase do Pomodoro ou o intervalo venceu: pergunta ao servidor já.
  const passou = app.agora() - s.agora;
  const p = s.pomodoro;
  const venceu =
    (p && !p.pendente && ((p.fase === 'foco' && s.tipo === 'estudo') || (p.fase !== 'foco' && s.tipo === 'intervalo'))
      && p.decorrido_ms + passou >= p.duracao_ms)
    || (!p && s.tipo === 'intervalo' && s.limite_do_intervalo_min > 0 && app.agora() >= s.desde + s.limite_do_intervalo_min * MIN);
  if (venceu && Date.now() - ultimoPedidoPorVencimento > 5000) {
    ultimoPedidoPorVencimento = Date.now();
    app.recarregarSessao().catch(() => {});
  }
}

function esquecer() {
  app.eu = null;
  app.sessao = null;
  app.historico = [];
  chaveDaSessao = '';
  raiz.innerHTML = '';
  location.hash = '';
  desenhar();
}

async function iniciar() {
  if (!raiz.querySelector('.esq-app')) raiz.innerHTML = esqueletoApp();
  try {
    // Os três pedidos são independentes: saem juntos em vez de um esperar o outro.
    await Promise.all([app.recarregarEu(), app.recarregarSessao(), atualizarHistorico()]);
  } catch (e) {
    if (api.logado()) {
      raiz.innerHTML = `<div class="carregando"><p>${esc(e.message)}</p><button>Tentar de novo</button></div>`;
      raiz.querySelector('button').onclick = () => { raiz.innerHTML = esqueletoApp(); iniciar(); };
      return;
    }
  }
  raiz.innerHTML = '';
  desenhar();
}

aplicarTema(temaSalvo());
api.quandoPerderSessao(() => { if (app.eu) esquecer(); });
window.addEventListener('hashchange', () => { if (app.eu) desenhar(); });
setInterval(tique, 1000);
// Sinal de vida: é o que mantém você "online" para os amigos e o cronômetro correndo.
setInterval(() => { if (app.eu) app.recarregarSessao().catch(() => {}); }, 20_000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && app.eu) app.recarregarSessao().catch(() => {});
});

await api.carregarSessao(); // no app, o login lembrado vem do cofre do Windows
if (api.logado()) {
  raiz.innerHTML = esqueletoApp(); // a forma da tela até chegarem os dados
  iniciar();
} else desenhar();
iniciarAtualizacoes(); // só faz algo no app desktop
