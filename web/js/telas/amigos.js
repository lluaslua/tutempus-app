// Adicionar amigos, responder pedidos e o ranking de tempo de estudo.
import { app } from '../app.js';
import { pedir, visto } from '../api.js';
import { face } from '../avatar.js';
import { duracao } from '../stats.js';
import { avisar, confirmar, esc, esqueletoLista } from '../ui.js';

const PERIODOS = [['hoje_ms', 'Hoje'], ['semana_ms', '7 dias'], ['mes_ms', '30 dias']];

const pessoa = (p, acoes) => `
  <li class="pessoa">
    <a href="#/perfil/${esc(p.usuario)}">${face(p, 42)}
      <span><strong>${esc(p.nome)}</strong><small>@${esc(p.usuario)}</small></span></a>
    <span class="pessoa-acoes">${acoes}</span>
  </li>`;
const botao = (acao, p, texto, classe = '') =>
  `<button class="${classe}" data-fazer="${acao}" data-alvo="${esc(p.usuario)}">${texto}</button>`;

export function telaAmigos(el) {
  el.innerHTML = `
    <div class="cabecalho"><h1>Amigos</h1><p>Encontre gente para estudar junto e compare o tempo de vocês</p></div>
    <div class="grade">
      <div class="coluna c12">
        <section class="bloco">
          <header><h3>Adicionar amigo</h3></header>
          <input type="search" data-busca placeholder="Buscar por nome de usuário" autocomplete="off" aria-label="Buscar por nome de usuário">
          <ul class="pessoas" data-resultados></ul>
          <p class="apoio">O seu é <b>@${esc(app.eu.usuario)}</b>. Passe para os amigos te acharem.</p>
        </section>
        <section class="bloco" data-recebidos-bloco hidden>
          <header><h3>Pedidos recebidos</h3></header>
          <ul class="pessoas" data-recebidos></ul>
        </section>
        <section class="bloco" data-enviados-bloco hidden>
          <header><h3>Pedidos enviados</h3></header>
          <ul class="pessoas" data-enviados></ul>
        </section>
      </div>
      <section class="bloco c12">
        <header><h3>Ranking de estudo</h3>
          <div class="segmentado" role="group" aria-label="Período">
            ${PERIODOS.map(([k, r], i) => `<button data-periodo="${k}" aria-pressed="${i === 1}">${r}</button>`).join('')}
          </div>
        </header>
        <ol class="ranking" data-ranking>${esqueletoLista()}</ol>
      </section>
    </div>`;
  const $ = (q) => el.querySelector(q);
  let periodo = 'semana_ms', sala = null, vez = 0;

  function desenharRanking() {
    if (!sala) return;
    const todos = [{ ...sala.eu, souEu: true }, ...sala.amigos].sort((a, b) => b[periodo] - a[periodo]);
    const teto = Math.max(1, ...todos.map((p) => p[periodo]));
    $('[data-ranking]').innerHTML = todos.map((p, i) => `
      <li class="${p.souEu ? 'sou-eu' : ''}">
        <span class="posicao">${i + 1}º</span>
        <a href="#/perfil/${esc(p.usuario)}">${face(p, 42)}</a>
        <div class="ranking-meio">
          <div><a href="#/perfil/${esc(p.usuario)}"><strong>${p.souEu ? 'Você' : esc(p.nome)}</strong></a>
            <i class="ponto ${p.status}" title="${p.status}"></i>
            <span class="ranking-tempo">${duracao(p[periodo])}</span></div>
          <div class="trilho"><i style="width:${(p[periodo] / teto) * 100}%"></i></div>
        </div>
        ${p.souEu ? '<span></span>' : botao('desfazer', p, 'Remover', 'discreto')}
      </li>`).join('') + (sala.amigos.length ? '' : '<p class="apoio">Você ainda não tem amigos por aqui. Busque alguém pelo nome de usuário.</p>');
  }

  function mostrar(s, p) {
    sala = s;
    $('[data-recebidos-bloco]').hidden = !p.recebidos.length;
    $('[data-recebidos]').innerHTML = p.recebidos.map((x) =>
      pessoa(x, botao('adicionar', x, 'Aceitar', 'primario') + botao('recusar', x, 'Recusar'))).join('');
    $('[data-enviados-bloco]').hidden = !p.enviados.length;
    $('[data-enviados]').innerHTML = p.enviados.map((x) => pessoa(x, botao('cancelar', x, 'Cancelar'))).join('');
    desenharRanking();
  }

  async function carregar() {
    try {
      const [s, p] = await Promise.all([pedir('GET', '/sala'), pedir('GET', '/amigos/pedidos')]);
      mostrar(s, p);
    } catch (e) {
      avisar(e.message, true);
    }
  }

  async function buscar() {
    const q = $('[data-busca]').value.trim(), esta = ++vez;
    if (q.length < 2) { $('[data-resultados]').innerHTML = ''; return; }
    let achados;
    try { achados = await pedir('GET', '/usuarios?q=' + encodeURIComponent(q)); } catch (e) { return avisar(e.message, true); }
    if (esta !== vez) return;
    const acoes = {
      nenhuma: (p) => botao('adicionar', p, 'Adicionar', 'primario'),
      recebido: (p) => botao('adicionar', p, 'Aceitar', 'primario'),
      enviado: () => '<span class="apoio">Pedido enviado</span>',
      amigos: () => '<span class="apoio">Já são amigos</span>',
    };
    $('[data-resultados]').innerHTML = achados.length
      ? achados.map((p) => pessoa(p, acoes[p.relacao](p))).join('')
      : '<li class="apoio">Ninguém com esse nome de usuário.</li>';
  }

  let espera;
  $('[data-busca]').addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(buscar, 300);
  });
  el.addEventListener('click', async (e) => {
    const p = e.target.closest('[data-periodo]');
    if (p) {
      periodo = p.dataset.periodo;
      el.querySelectorAll('[data-periodo]').forEach((b) => b.setAttribute('aria-pressed', b === p));
      return desenharRanking();
    }
    const b = e.target.closest('[data-fazer]');
    if (!b) return;
    const alvo = b.dataset.alvo, acao = b.dataset.fazer;
    if (acao === 'desfazer' && !(await confirmar('Remover amigo', `Você e @${alvo} deixam de ver o painel um do outro.`, 'Remover'))) return;
    b.disabled = true;
    try {
      const r = await pedir(acao === 'adicionar' ? 'POST' : 'DELETE', '/amigos/' + encodeURIComponent(alvo));
      if (acao === 'adicionar') avisar(r.relacao === 'amigos' ? 'Agora vocês são amigos!' : 'Pedido enviado.');
      await Promise.all([carregar(), buscar(), app.recarregarSessao()]);
    } catch (err) {
      avisar(err.message, true);
      b.disabled = false;
    }
  });

  const [vs, vp] = [visto('/sala'), visto('/amigos/pedidos')];
  if (vs && vp) mostrar(vs.dados, vp.dados); // mostra já o que viu da última vez
  carregar();
  const intervalo = setInterval(() => { if (!document.hidden) carregar(); }, 30_000);
  return () => { clearInterval(intervalo); clearTimeout(espera); };
}
