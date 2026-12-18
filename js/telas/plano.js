// Plano de estudo: metas por dia da semana, matérias e roteiro.
import { app } from '../app.js';
import { pedir } from '../api.js';
import { DIAS } from '../stats.js';
import { avisar, confirmar, esc } from '../ui.js';

const CORES = ['#2f9e6b', '#4b73d9', '#e8813a', '#c94f7c', '#8b5fd3', '#d8a520', '#2aa5b8', '#d1495b'];

export function telaPlano(el) {
  function desenhar() {
    const { plano, materias, config } = app.eu;
    const ativas = materias.filter((m) => !m.arquivada);
    const r = config.roteiro;
    const blocos = (grupo) => r[grupo].map((b, i) => `
      <li class="bloco-do-roteiro">
        <select data-bloco="${grupo}" data-i="${i}" data-campo="materia_id" aria-label="Matéria do bloco">
          ${ativas.map((m) => `<option value="${esc(m.id)}" ${m.id === b.materia_id ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}
        </select>
        <label class="com-unidade"><input type="number" min="1" max="720" value="${b.minutos}" data-bloco="${grupo}" data-i="${i}" data-campo="minutos" aria-label="Minutos"><span>min</span></label>
        <button class="discreto" data-tirar="${grupo}" data-i="${i}">Remover</button>
      </li>`).join('');
    el.innerHTML = `
      <div class="cabecalho"><h1>Plano de estudo</h1><p>Dias da semana, metas e matérias</p></div>
      <div class="coluna estreita">
        <section class="bloco">
          <header><h3>Metas da semana</h3></header>
          <form data-plano>
            <ul class="semana">${[1, 2, 3, 4, 5, 6, 0].map((d) => `
              <li>
                <label class="interruptor"><input type="checkbox" name="ativo${d}" ${plano[d].ativo ? 'checked' : ''}><span>${DIAS[d]}</span></label>
                <label class="com-unidade"><input type="number" name="h${d}" min="0" max="24" value="${Math.floor(plano[d].meta_min / 60)}" aria-label="Horas"><span>h</span></label>
                <label class="com-unidade"><input type="number" name="m${d}" min="0" max="59" value="${plano[d].meta_min % 60}" aria-label="Minutos"><span>min</span></label>
              </li>`).join('')}</ul>
            <button class="primario">Salvar metas</button>
          </form>
        </section>
        <section class="bloco">
          <header><h3>Matérias</h3></header>
          ${ativas.length ? `<ul class="materias">${ativas.map((m) => `
            <li>
              <input type="color" value="${esc(m.cor)}" data-materia="${esc(m.id)}" data-campo="cor" aria-label="Cor">
              <input value="${esc(m.nome)}" maxlength="40" data-materia="${esc(m.id)}" data-campo="nome" aria-label="Nome da matéria">
              <button class="discreto" data-arquivar="${esc(m.id)}">Arquivar</button>
            </li>`).join('')}</ul>` : '<p class="apoio">Nenhuma matéria ainda.</p>'}
          <form class="linha-nova" data-nova-materia>
            <input type="color" name="cor" value="${CORES[materias.length % CORES.length]}" aria-label="Cor">
            <input name="nome" placeholder="Nova matéria (ex.: Matemática)" required maxlength="40">
            <button>Adicionar</button>
          </form>
          <p class="apoio">Os amigos veem o nome da matéria que você está estudando.</p>
        </section>
        <section class="bloco">
          <header><h3>Roteiro de matérias</h3>
            <label class="interruptor"><input type="checkbox" data-roteiro-ativo ${r.ativo ? 'checked' : ''} ${ativas.length ? '' : 'disabled'}><span>Ligado</span></label></header>
          <p class="apoio">A matéria troca sozinha conforme o tempo que você estuda no dia. Pausas não gastam o bloco.</p>
          ${ativas.length ? `
            <p class="rotulo">Blocos principais</p><ul class="roteiro">${blocos('blocos')}</ul>
            <button data-por="blocos">Adicionar bloco</button>
            <p class="rotulo">Se sobrar tempo</p><ul class="roteiro">${blocos('excedente')}</ul>
            <button data-por="excedente">Adicionar bloco extra</button>`
    : '<p class="apoio">Cadastre uma matéria para montar o roteiro.</p>'}
        </section>
      </div>`;
  }

  async function fazer(f, msg) {
    try {
      await f();
      await app.recarregarEu();
      await app.recarregarSessao();
      if (msg) avisar(msg);
    } catch (e) {
      avisar(e.message, true);
    }
    desenhar();
  }
  const salvarConfig = (mudar) => fazer(() => {
    const c = structuredClone(app.eu.config);
    mudar(c);
    return pedir('PUT', '/eu/config', c);
  });

  el.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (e.target.matches('[data-plano]')) {
      const plano = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
        ativo: f.has('ativo' + d),
        meta_min: Math.min(1440, (Number(f.get('h' + d)) || 0) * 60 + (Number(f.get('m' + d)) || 0)),
      }));
      fazer(() => pedir('PUT', '/eu/plano', plano), 'Metas salvas.');
    } else {
      fazer(() => pedir('POST', '/eu/materias', { nome: f.get('nome'), cor: f.get('cor') }), 'Matéria criada.');
    }
  });
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.materia) {
      const m = { ...app.eu.materias.find((x) => x.id === t.dataset.materia), [t.dataset.campo]: t.value };
      fazer(() => pedir('PATCH', '/eu/materias/' + encodeURIComponent(m.id), { nome: m.nome, cor: m.cor }));
    } else if (t.matches('[data-roteiro-ativo]')) {
      salvarConfig((c) => { c.roteiro.ativo = t.checked; });
    } else if (t.dataset.bloco) {
      salvarConfig((c) => {
        c.roteiro[t.dataset.bloco][t.dataset.i][t.dataset.campo] =
          t.dataset.campo === 'minutos' ? Math.round(Number(t.value)) || 1 : t.value;
      });
    }
  });
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.arquivar) {
      if (!(await confirmar('Arquivar matéria', 'Ela some das escolhas, mas o tempo já estudado continua nos relatórios.', 'Arquivar'))) return;
      fazer(() => pedir('DELETE', '/eu/materias/' + encodeURIComponent(b.dataset.arquivar)));
    } else if (b.dataset.por) {
      const primeira = app.eu.materias.find((m) => !m.arquivada);
      salvarConfig((c) => c.roteiro[b.dataset.por].push({ materia_id: primeira.id, minutos: 50 }));
    } else if (b.dataset.tirar) {
      salvarConfig((c) => c.roteiro[b.dataset.tirar].splice(Number(b.dataset.i), 1));
    }
  });
  desenhar();
}
