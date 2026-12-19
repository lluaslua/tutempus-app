// A sala de estudos: você e os amigos, cada um na sua mesa.
import { app, estadoDe } from '../app.js';
import { pedir, visto } from '../api.js';
import { mesa } from '../avatar.js';
import { relogio } from '../stats.js';
import { esc, icone, esqueletoMesas } from '../ui.js';

const ORDEM = { estudando: 0, online: 1, offline: 2 };
const ROTULOS = { estudando: 'Estudando', online: 'Online', offline: 'Offline' };

function legenda(p) {
  if (p.status === 'estudando') return p.materia ? p.materia.nome : 'Estudando';
  if (p.status === 'online') {
    if (p.atividade === 'pausa_rapida') return 'Em pausa';
    if (p.atividade === 'intervalo') return 'No intervalo';
    if (p.atividade === 'encerrado') return 'Encerrou por hoje';
  }
  return ROTULOS[p.status];
}

export function telaSala(el) {
  el.innerHTML = `
    <div class="cabecalho"><h1>Sala de estudos</h1><p>Estudem juntos, inspirem-se</p></div>
    <div class="sala">
      <div class="sala-topo">
        <div>
          <span class="apoio" data-sala-estado></span>
          <strong class="sala-relogio" data-sala-relogio></strong>
        </div>
        <button class="sala-play" data-play></button>
      </div>
      <div class="sala-barra">
        <span class="contagem"><i class="ponto estudando"></i><b data-n="estudando">0</b> estudando</span>
        <span class="contagem"><i class="ponto online"></i><b data-n="online">0</b> online</span>
        <span class="contagem"><i class="ponto offline"></i><b data-n="offline">0</b> offline</span>
      </div>
      <div class="mesas" data-mesas>${esqueletoMesas()}</div>
    </div>`;
  const $ = (q) => el.querySelector(q);
  let dados = null, recebidoEm = 0, chaveDoBotao = '';

  function desenhar() {
    const todos = [{ ...dados.eu, souEu: true },
      ...dados.amigos.slice().sort((a, b) => ORDEM[a.status] - ORDEM[b.status] || b.hoje_ms - a.hoje_ms)];
    for (const k in ORDEM) $(`[data-n="${k}"]`).textContent = todos.filter((p) => p.status === k).length;
    $('[data-mesas]').innerHTML = todos.map((p) => `
      <a class="lugar ${p.status}${p.souEu ? ' sou-eu' : ''}" href="#/perfil/${esc(p.usuario)}" data-usuario="${esc(p.usuario)}">
        <span class="status"><i class="ponto ${p.status}"></i>${ROTULOS[p.status]}</span>
        ${mesa(p.avatar, p.status)}
        <strong>${p.souEu ? 'Você' : esc(p.nome)}</strong>
        <span class="o-que">${p.materia ? `<i class="amostra" style="background:${esc(p.materia.cor)}"></i>` : ''}${esc(legenda(p))}</span>
        <span class="tempo" data-base="${p.hoje_ms}" data-corre="${p.status === 'estudando' ? 1 : 0}"></span>
      </a>`).join('') + `
      <a class="lugar convidar" href="#/amigos">
        <span class="convidar-icone">${icone('mais', 34)}</span>
        <strong>Adicionar amigo</strong>
      </a>`;
    ticar();
  }

  function ticar() {
    const s = app.sessao;
    const [texto] = estadoDe(s.tipo);
    $('[data-sala-estado]').textContent = `${texto} · seu tempo hoje`;
    $('[data-sala-relogio]').textContent = relogio(app.estudadoHoje());
    const estudando = s.tipo === 'estudo';
    if (String(estudando) !== chaveDoBotao) {
      chaveDoBotao = String(estudando);
      const b = $('[data-play]');
      b.innerHTML = icone(estudando ? 'pausa' : 'play', 26);
      b.title = estudando ? 'Pausa rápida' : 'Estudar';
      b.setAttribute('aria-label', b.title);
    }
    const passou = Date.now() - recebidoEm;
    for (const t of el.querySelectorAll('[data-base]')) {
      t.textContent = relogio(Number(t.dataset.base) + (t.dataset.corre === '1' ? passou : 0));
    }
  }

  async function carregar() {
    try {
      dados = await pedir('GET', '/sala');
    } catch (e) {
      if (!dados) $('[data-mesas]').innerHTML = `<p class="apoio">${esc(e.message)}</p>`;
      return;
    }
    recebidoEm = Date.now();
    if (el.isConnected) desenhar();
  }

  $('[data-play]').onclick = async () => {
    await app.agir({ acao: app.sessao.tipo === 'estudo' ? 'pausa_rapida' : 'estudar' });
    carregar();
  };
  const guardado = visto('/sala');
  if (guardado) { dados = guardado.dados; recebidoEm = guardado.em; desenhar(); } // mostra já o que viu da última vez
  carregar();
  const intervalo = setInterval(() => { if (!document.hidden) carregar(); }, 10_000);
  document.addEventListener('tique', ticar);
  return () => {
    clearInterval(intervalo);
    document.removeEventListener('tique', ticar);
  };
}
