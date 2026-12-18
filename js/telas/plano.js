// Plano de estudo: metas por dia da semana, matérias e roteiro.
import { app } from '../app.js';
import { pedir } from '../api.js';
import { DIAS, duracao } from '../stats.js';
import { avisar, confirmar, esc, icone } from '../ui.js';

const CORES = ['#2f9e6b', '#4b73d9', '#e8813a', '#c94f7c', '#8b5fd3', '#d8a520', '#2aa5b8', '#d1495b'];

export function telaPlano(el) {
  function desenhar() {
    const { plano, materias, config } = app.eu;
    const ativas = materias.filter((m) => !m.arquivada);
    const r = config.roteiro;
    const nomeDe = (id) => ativas.find((m) => m.id === id)?.nome ?? 'matéria';
    const blocos = (grupo) => r[grupo].map((b, i) => `
      <li class="bloco-do-roteiro">
        <select data-bloco="${grupo}" data-i="${i}" data-campo="materia_id" aria-label="Matéria do bloco ${i + 1}">
          ${ativas.map((m) => `<option value="${esc(m.id)}" ${m.id === b.materia_id ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}
        </select>
        <label class="com-unidade"><input type="number" inputmode="numeric" min="1" max="720" value="${b.minutos}" data-bloco="${grupo}" data-i="${i}" data-campo="minutos" aria-label="Minutos do bloco ${i + 1}"><span>min</span></label>
        <button class="discreto" data-tirar="${grupo}" data-i="${i}" aria-label="Remover bloco ${i + 1} (${esc(nomeDe(b.materia_id))})">Remover</button>
      </li>`).join('');
    const soma = (grupo) => r[grupo].reduce((a, b) => a + b.minutos, 0);
    const resumo = (grupo) => (r[grupo].length ? ` · ${duracao(soma(grupo) * 60_000)}` : '');
    const total = [0, 1, 2, 3, 4, 5, 6].reduce((a, d) => a + (plano[d].ativo ? plano[d].meta_min : 0), 0);
    el.innerHTML = `
      <div class="cabecalho"><h1>Plano de estudo</h1><p>Dias da semana, metas e matérias</p></div>
      <div class="plano">
        <section class="bloco plano-metas" aria-labelledby="t-metas">
          <header>
            <div><h3 id="t-metas">Metas da semana</h3><p class="apoio">Quanto você quer estudar em cada dia.</p></div>
            <p class="total-semana" aria-live="polite"><span class="apoio">Total</span> <strong data-total>${duracao(total * 60_000)}</strong></p>
          </header>
          <form data-plano>
            <ul class="semana">${[1, 2, 3, 4, 5, 6, 0].map((d) => {
    const lig = plano[d].ativo;
    return `
              <li class="${lig ? '' : 'off'}">
                <label class="interruptor"><input type="checkbox" name="ativo${d}" ${lig ? 'checked' : ''}><span>${DIAS[d]}</span></label>
                <label class="com-unidade"><input type="number" inputmode="numeric" name="h${d}" min="0" max="24" value="${Math.floor(plano[d].meta_min / 60)}" aria-label="${DIAS[d]}: horas" ${lig ? '' : 'readonly aria-disabled="true"'}><span>h</span></label>
                <label class="com-unidade"><input type="number" inputmode="numeric" name="m${d}" min="0" max="59" value="${plano[d].meta_min % 60}" aria-label="${DIAS[d]}: minutos" ${lig ? '' : 'readonly aria-disabled="true"'}><span>min</span></label>
              </li>`;
  }).join('')}</ul>
            <div class="acoes">
              <button class="primario" data-salvar disabled>Salvar metas</button>
              <button type="button" class="discreto" data-igualar title="Copia a meta do primeiro dia ligado para os outros dias ligados">Igualar dias ligados</button>
            </div>
          </form>
        </section>
        <div class="plano-lateral">
          <section class="bloco" aria-labelledby="t-materias">
            <header><div><h3 id="t-materias">Matérias</h3><p class="apoio">Os amigos veem a matéria que você está estudando.</p></div></header>
            ${ativas.length ? `<ul class="materias">${ativas.map((m) => `
              <li>
                <input type="color" value="${esc(m.cor)}" data-materia="${esc(m.id)}" data-campo="cor" aria-label="Cor de ${esc(m.nome)}">
                <input value="${esc(m.nome)}" maxlength="40" data-materia="${esc(m.id)}" data-campo="nome" aria-label="Nome da matéria">
                <button class="discreto" data-arquivar="${esc(m.id)}" aria-label="Arquivar ${esc(m.nome)}">Arquivar</button>
              </li>`).join('')}</ul>` : `
              <div class="vazio">
                <span class="vazio-icone">${icone('livro', 22)}</span>
                <div><strong>Nenhuma matéria ainda</strong>
                <p class="apoio">Cadastre o que você estuda para separar o tempo por matéria e montar o roteiro.</p></div>
              </div>`}
            <form class="linha-nova" data-nova-materia>
              <label class="campo-cor"><span class="rotulo">Cor</span>
                <input type="color" name="cor" value="${CORES[materias.length % CORES.length]}" aria-label="Cor da nova matéria"></label>
              <label class="campo cresce"><span class="rotulo">Nova matéria</span>
                <input name="nome" placeholder="Ex.: Matemática" required maxlength="40" autocomplete="off"></label>
              <button>Adicionar</button>
            </form>
          </section>
          <section class="bloco" aria-labelledby="t-roteiro">
            <header>
              <div><h3 id="t-roteiro">Roteiro de matérias</h3>
              <p class="apoio">A matéria troca sozinha conforme o tempo que você estuda no dia. Pausas não gastam o bloco.</p></div>
              <label class="interruptor"><input type="checkbox" data-roteiro-ativo ${r.ativo ? 'checked' : ''} ${ativas.length ? '' : 'disabled'}><span>${r.ativo ? 'Ligado' : 'Desligado'}</span></label>
            </header>
            ${ativas.length ? `
              <p class="rotulo">Blocos principais${resumo('blocos')}</p>
              ${r.blocos.length ? `<ul class="roteiro">${blocos('blocos')}</ul>` : '<p class="apoio">Nenhum bloco ainda.</p>'}
              <button data-por="blocos">${icone('mais', 16)} Adicionar bloco</button>
              <p class="rotulo">Se sobrar tempo${resumo('excedente')}</p>
              ${r.excedente.length ? `<ul class="roteiro">${blocos('excedente')}</ul>` : '<p class="apoio">Nenhum bloco extra.</p>'}
              <button data-por="excedente">${icone('mais', 16)} Adicionar bloco extra</button>`
    : '<p class="apoio">Cadastre uma matéria para montar o roteiro.</p>'}
          </section>
        </div>
      </div>`;
  }

  // Meta da semana: total ao vivo, dia desligado fica só leitura e o botão salvar só acende com mudança.
  function atualizarForm(form) {
    let minutos = 0;
    for (const d of [0, 1, 2, 3, 4, 5, 6]) {
      const lig = form.elements['ativo' + d].checked;
      const li = form.elements['ativo' + d].closest('li');
      li.classList.toggle('off', !lig);
      for (const n of ['h', 'm']) {
        const campo = form.elements[n + d];
        campo.readOnly = !lig;
        if (lig) campo.removeAttribute('aria-disabled'); else campo.setAttribute('aria-disabled', 'true');
      }
      if (lig) minutos += (Number(form.elements['h' + d].value) || 0) * 60 + (Number(form.elements['m' + d].value) || 0);
    }
    el.querySelector('[data-total]').textContent = duracao(minutos * 60_000);
    form.querySelector('[data-salvar]').disabled = false;
  }
  el.addEventListener('input', (e) => { if (e.target.closest('[data-plano]')) atualizarForm(e.target.form); });
  el.addEventListener('change', (e) => { if (e.target.name?.startsWith('ativo')) atualizarForm(e.target.form); });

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
    if (b.matches('[data-igualar]')) {
      const form = b.form;
      const base = [1, 2, 3, 4, 5, 6, 0].find((d) => form.elements['ativo' + d].checked);
      if (base === undefined) return avisar('Ligue pelo menos um dia primeiro.', true);
      for (const d of [0, 1, 2, 3, 4, 5, 6]) {
        if (!form.elements['ativo' + d].checked) continue;
        form.elements['h' + d].value = form.elements['h' + base].value;
        form.elements['m' + d].value = form.elements['m' + base].value;
      }
      atualizarForm(form);
    } else if (b.dataset.arquivar) {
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
