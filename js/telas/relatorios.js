import { app, estadoDe } from '../app.js';
import { nomesDasMaterias } from '../dashboard.js';
import { barras, barrasDeDias, barrasPorHora } from '../graficos.js';
import * as S from '../stats.js';
import { ENCERRAR } from './painel.js';

const PERIODOS = [7, 30, 90, 365];

export function telaRelatorios(el) {
  let periodo = 30;

  function desenhar() {
    const agora = app.agora(), fuso = app.eu.fuso_min, segs = app.historico;
    const cab = `<div class="cabecalho"><h1>Relatórios</h1><p>Como têm sido seus estudos</p></div>`;
    if (!segs.length) {
      el.innerHTML = cab + '<section class="bloco vazio"><h3>Ainda não há o que mostrar</h3><p class="apoio">Assim que você estudar pela primeira vez, os relatórios começam a aparecer aqui.</p></section>';
      return;
    }
    const serie = S.serieDiaria(segs, app.eu.plano, periodo, agora, fuso);
    const r = S.resumir(serie, segs, agora);
    const seq = S.sequencia(S.serieDiaria(segs, app.eu.plano, 400, agora, fuso));
    const d = S.disciplina(segs, r.de, r.ate, agora);
    const de = nomesDasMaterias(app.eu.materias);
    const t = S.totaisEntre(segs, r.de, r.ate, agora);
    const motivos = {};
    for (const s of segs) {
      if (!s.motivo || s.tipo === 'encerrado' || s.inicio < r.de) continue;
      const m = (motivos[s.motivo] ||= { qtd: 0, ms: 0 });
      m.qtd++;
      m.ms += (s.fim ?? agora) - s.inicio;
    }
    const resumo = (rotulo, valor, apoio) =>
      `<section class="bloco c3"><p class="rotulo">${rotulo}</p><p class="grande">${valor}</p><p class="apoio">${apoio}</p></section>`;
    el.innerHTML = cab + `
      <div class="segmentado periodo" role="group" aria-label="Período">
        ${PERIODOS.map((p) => `<button data-periodo="${p}" aria-pressed="${p === periodo}">${p} dias</button>`).join('')}
      </div>
      <div class="grade">
        ${resumo('Total estudado', S.duracao(r.estudo), `média de ${S.duracao(r.media)} nos dias em que estudou`)}
        ${resumo('Metas batidas', `${r.cumpridos} <small>de ${r.diasDeMeta}</small>`, r.taxa === null ? 'Sem dias de estudo no período' : Math.round(r.taxa * 100) + '% dos dias de estudo')}
        ${resumo('Tempo que faltou', S.duracao(r.faltou), 'nos dias de meta que já acabaram')}
        ${resumo('Sequência', `${seq.atual} <small>${seq.atual === 1 ? 'dia' : 'dias'}</small>`, `melhor: ${seq.melhor}`)}
        <section class="bloco c12">
          <header><h3>Estudo por dia</h3>${r.melhorDia ? `<span class="apoio">melhor dia: ${S.dataCurta(r.melhorDia.inicio, fuso)} · ${S.duracao(r.melhorDia.estudo)}</span>` : ''}</header>
          ${barrasDeDias(serie, fuso)}
        </section>
        <section class="bloco c6">
          <header><h3>Para onde foi o tempo</h3></header>
          ${barras(['estudo', 'pausa_rapida', 'intervalo'].map((k) => ({ rotulo: estadoDe(k)[0], valor: t[k], texto: S.duracao(t[k]), cor: estadoDe(k)[1] })))}
        </section>
        <section class="bloco c6">
          <header><h3>Por matéria</h3></header>
          ${barras(S.porMateria(segs, r.de, r.ate, agora).map((m) => ({ rotulo: de(m.id).nome, valor: m.ms, texto: S.duracao(m.ms), cor: de(m.id).cor })))}
        </section>
        <section class="bloco c12">
          <header><h3>Disciplina nas pausas</h3><span class="apoio">o que passou do previsto e o que foi justificado</span></header>
          <div class="disciplina">
            <div>
              <p class="rotulo">Pausas rápidas</p>
              ${d.pausas.comPrevisao
    ? `<p class="grande">${d.pausas.dentro} <small>de ${d.pausas.comPrevisao} dentro do previsto</small></p>
                 <p class="${d.pausas.acima ? 'negativo' : 'positivo'}">${d.pausas.acima ? `${d.pausas.acima} acima do previsto · +${S.duracao(d.pausas.excesso)}` : 'Nenhuma passou do previsto'}</p>`
    : `<p class="apoio">${d.pausas.qtd ? 'As pausas do período não tinham motivo escolhido.' : 'Nenhuma pausa rápida no período.'}</p>`}
            </div>
            <div>
              <p class="rotulo">Intervalos livres</p>
              <p class="grande">${d.intervalos.necessidade.qtd} <small>por necessidade · ${S.duracao(d.intervalos.necessidade.ms)}</small></p>
              <p class="${d.intervalos.lazer.qtd ? 'negativo' : 'positivo'}">${d.intervalos.lazer.qtd ? `${d.intervalos.lazer.qtd} de lazer sem encerrar · ${S.duracao(d.intervalos.lazer.ms)}` : 'Nenhum lazer sem encerrar'}</p>
              ${d.intervalos.pomodoro.qtd ? `<p class="apoio">${d.intervalos.pomodoro.qtd} pausas do Pomodoro (esperadas, não pesam).</p>` : ''}
            </div>
            <div>
              <p class="rotulo">Encerrou antes da meta</p>
              <p class="grande ${d.encerramentos.antecipados ? 'negativo' : 'positivo'}">${d.encerramentos.antecipados} <small>${d.encerramentos.antecipados === 1 ? 'vez' : 'vezes'}</small></p>
              ${Object.entries(d.encerramentos.porCodigo).map(([c, n]) => `<p class="apoio">${ENCERRAR.find((x) => x[0] === c)?.[1] || c}: ${n}×</p>`).join('')}
            </div>
          </div>
        </section>
        <section class="bloco c12">
          <header><h3>O que mais parou você</h3><span class="apoio">só você vê</span></header>
          ${barras(Object.entries(motivos).sort((a, b) => b[1].ms - a[1].ms).slice(0, 6).map(([nome, m]) => ({ rotulo: nome, valor: m.ms, texto: `${m.qtd}× · ${S.duracao(m.ms)}`, cor: 'var(--roxo)' })), 'Nenhuma pausa com motivo no período.')}
        </section>
        <section class="bloco c6">
          <header><h3>Por dia da semana</h3></header>
          ${barras(S.porDiaDaSemana(serie).map((x) => ({ rotulo: S.DIAS[x.dia], valor: x.media, texto: S.duracao(x.media) })))}
          <p class="apoio">Média de estudo em cada dia da semana, no período.</p>
        </section>
        <section class="bloco c6">
          <header><h3>Por hora do dia</h3></header>
          ${barrasPorHora(S.porHora(segs, r.de, r.ate, agora, fuso))}
        </section>
      </div>`;
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-periodo]');
    if (!b) return;
    periodo = Number(b.dataset.periodo);
    desenhar();
  });
  desenhar();
  document.addEventListener('sessao', desenhar);
  return () => document.removeEventListener('sessao', desenhar);
}
