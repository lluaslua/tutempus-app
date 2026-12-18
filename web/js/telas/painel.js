import { app, estadoDe } from '../app.js';
import { anel } from '../graficos.js';
import { blocosDoPainel, hojeEmNumeros } from '../dashboard.js';
import { duracao, relogio, MIN } from '../stats.js';
import { dialogo, esc, icone } from '../ui.js';

const NECESSIDADE = [
  ['documento', 'Enviar ou receber um documento'], ['contato', 'Falar com alguém (trabalho, família)'],
  ['material', 'Buscar um material de estudo'], ['urgente', 'Resolver algo urgente'], ['outra_necessidade', 'Outra necessidade'],
];
const LAZER = [
  ['jogar', 'Jogar'], ['video', 'Vídeos ou redes sociais'], ['amigos', 'Conversar com amigos'],
  ['espairecer', 'Espairecer a cabeça'], ['outro_lazer', 'Outro lazer'],
];
export const ENCERRAR = [
  ['cansaco', 'Cansaço'], ['saude', 'Dor ou mal-estar'], ['imprevisto', 'Imprevisto'], ['compromisso', 'Compromisso'],
  ['sem_foco', 'Sem foco ou desânimo'], ['lazer', 'Quero fazer algo de lazer'], ['tecnico', 'Problema técnico'], ['outro', 'Outro motivo'],
];
const FASES = { foco: 'Foco', pausa_curta: 'Pausa curta', pausa_longa: 'Pausa longa' };

const chips = (lista) => `<div class="chips">${lista.map(([c, r]) =>
  `<button type="button" class="chip" data-codigo="${c}" aria-pressed="false">${esc(r)}</button>`).join('')}</div>`;

function dialogoDeMotivo(titulo, miolo, obrigatorio, botao, enviar) {
  const d = dialogo(titulo, `${miolo}
    <label class="campo"><span>Quer explicar melhor? (opcional, só você vê)</span><input name="nota" maxlength="120"></label>
    <div class="dialogo-acoes"><button data-fechar>Cancelar</button><button class="primario" data-ok ${obrigatorio ? 'disabled' : ''}>${botao}</button></div>`);
  let codigo = null;
  d.addEventListener('click', (e) => {
    const c = e.target.closest('[data-codigo]');
    if (!c) return;
    codigo = c.dataset.codigo;
    d.querySelectorAll('[data-codigo]').forEach((b) => b.setAttribute('aria-pressed', b === c));
    d.querySelector('[data-ok]').disabled = false;
  });
  d.querySelector('[data-ok]').onclick = () => {
    const nota = d.querySelector('[name=nota]').value;
    d.close();
    enviar(codigo, nota);
  };
}

function pedirIntervalo() {
  if (app.eu.config.pomodoro.ativo) return app.agir({ acao: 'intervalo' });
  dialogoDeMotivo('Intervalo livre', `
    <p class="apoio">O cronômetro para. Diga para que você precisa: isso fica registrado nos relatórios.</p>
    <p class="rotulo">Preciso fazer uma coisa</p>${chips(NECESSIDADE)}
    <p class="rotulo">É lazer</p>${chips(LAZER)}`,
  true, 'Começar intervalo', (codigo, nota) => app.agir({ acao: 'intervalo', codigo, nota }));
}

function pedirEncerrar() {
  const s = app.sessao;
  const falta = s.meta_ms == null ? 0 : s.meta_ms - app.estudadoHoje();
  if (falta <= 0) return app.agir({ acao: 'encerrar' });
  dialogoDeMotivo('Encerrar os estudos de hoje?', `
    <p class="apoio">Faltam ${duracao(falta)} para a meta. Encerrar agora fica registrado nos relatórios como encerramento antes da meta.</p>
    <p class="rotulo">Por que encerrar agora? (obrigatório)</p>${chips(ENCERRAR)}`,
  true, 'Encerrar por hoje', (codigo, nota) => app.agir({ acao: 'encerrar', codigo, nota }));
}

function controles(s) {
  const b = (acao, classe, ic, texto) => `<button class="${classe}" data-acao="${acao}">${icone(ic, 18)}${texto}</button>`;
  const dentro = ['estudo', 'pausa_rapida', 'intervalo'].includes(s.tipo);
  return `<div class="controles">
    ${!dentro ? b('estudar', 'primario', 'play', s.tipo === 'encerrado' ? 'Retomar os estudos' : 'Começar a estudar') : ''}
    ${s.tipo === 'pausa_rapida' || s.tipo === 'intervalo' ? b('estudar', 'primario', 'play', 'Voltar a estudar') : ''}
    ${s.tipo === 'estudo' ? b('pausa_rapida', '', 'pausa', 'Pausa rápida') : ''}
    ${s.tipo === 'estudo' || s.tipo === 'pausa_rapida' ? b('intervalo', '', 'cafe', 'Intervalo livre') : ''}
    ${dentro ? b('encerrar', 'perigo-leve', 'parar', 'Encerrar por hoje') : ''}
  </div>`;
}

function textos(s) {
  const batida = s.meta_ms != null && app.estudadoHoje() >= s.meta_ms;
  if (s.tipo === 'pausa_rapida') return ['Cronômetro parado', 'Diga o motivo da pausa: o que couber no tempo previsto não pesa.'];
  if (s.tipo === 'intervalo') return ['Hora de respirar', 'O tempo de intervalo fica registrado.'];
  if (s.tipo === 'encerrado') return ['Estudos encerrados por hoje', 'Dá para retomar a qualquer momento.'];
  if (batida) return ['Meta de hoje batida!', 'Pode seguir estudando se quiser: o tempo extra conta.'];
  if (s.tipo === 'estudo') return ['Foco total', 'Deixe esta aba aberta: se ela ficar fechada por mais de 5 minutos, o cronômetro para sozinho.'];
  return s.meta_ms == null
    ? ['Hoje é dia de folga', 'Se quiser estudar mesmo assim, o tempo também é registrado.']
    : ['Pronto para começar?', 'O cronômetro começa quando você clicar em começar.'];
}

export function telaPainel(el) {
  el.innerHTML = `<div class="cabecalho"><h1>Painel</h1><p>Sua sessão de hoje</p></div>
    <div class="grade">
      <section class="bloco c7" data-sessao></section>
      <section class="bloco c5"><header><h3>Hoje</h3><span class="apoio" data-meta></span></header><div data-hoje></div></section>
      <div class="contents" data-blocos></div>
    </div>`;
  const $ = (q) => el.querySelector(q);
  let chave = '', minuto = -1;

  function desenharSessao() {
    const s = app.sessao;
    const materias = app.eu.materias.filter((m) => !m.arquivada);
    const [titulo, sub] = textos(s);
    const [rotulo, cor] = estadoDe(s.tipo);
    $('[data-sessao]').innerHTML = `
      <div class="hero">
        ${anel(0, cor, `<span class="estado"><i class="amostra" style="background:${cor}"></i>${rotulo}</span>
          <strong class="relogio" data-relogio></strong><span class="apoio" data-legenda></span>`)}
        <div class="hero-texto">
          <h2>${titulo}</h2>
          <p class="apoio">${sub}</p>
          ${s.pomodoro ? `<p class="faixa">${icone('relogio', 18)}<span><b>${FASES[s.pomodoro.fase]}</b>
            ${s.pomodoro.fase === 'foco' ? ` ${s.pomodoro.ciclo + 1}/${s.pomodoro.ciclos_ate_longa}` : ''}
            · <span data-pomodoro></span></span></p>` : ''}
          ${s.tipo === 'intervalo' && !s.pomodoro && s.limite_do_intervalo_min > 0 ? '<p class="apoio">O cronômetro volta sozinho em <b data-volta></b>.</p>' : ''}
          ${materias.length ? `<label class="campo"><span>Matéria</span><select data-materia>
            <option value="">Sem matéria</option>
            ${materias.map((m) => `<option value="${esc(m.id)}" ${m.id === s.materia_id ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}
          </select></label>` : '<p class="apoio">Cadastre suas matérias em <a href="#/plano">Plano de estudo</a> para separar o tempo por matéria.</p>'}
          ${controles(s)}
          ${s.tipo === 'pausa_rapida' ? `<div class="motivo">
            <p class="rotulo">${s.motivo ? 'Motivo da pausa' : 'Por que parou?'}</p>
            <div class="chips">${app.eu.motivos.map((m) => `<button class="chip" data-motivo="${esc(m.id)}" aria-pressed="${m.nome === s.motivo}">${esc(m.nome)} · ${m.minutos} min</button>`).join('')}</div>
          </div>` : ''}
        </div>
      </div>`;
  }

  function ticar() {
    const s = app.sessao;
    const nova = JSON.stringify([s.tipo, s.desde, s.materia_id, s.motivo, s.meta_ms, s.pomodoro?.fase, s.pomodoro?.pendente, textos(s)]);
    // Só redesenha os controles quando algo mudou, para não fechar o seletor no meio do clique.
    if (nova !== chave) { chave = nova; desenharSessao(); }
    const estudado = app.estudadoHoje();
    let tempo, legenda, progresso = 0;
    if (s.meta_ms == null) [tempo, legenda] = [relogio(estudado), 'estudado hoje'];
    else if (estudado >= s.meta_ms) [tempo, legenda, progresso] = ['+' + relogio(estudado - s.meta_ms), 'além da meta', 1];
    else [tempo, legenda, progresso] = [relogio(s.meta_ms - estudado), 'para a meta de hoje', estudado / s.meta_ms];
    $('[data-relogio]').textContent = tempo;
    $('[data-legenda]').textContent = legenda;
    const arco = $('[data-anel]');
    arco.setAttribute('stroke-dashoffset', (2 * Math.PI * 88 * (1 - progresso)).toFixed(1));
    arco.setAttribute('opacity', progresso > 0 ? 1 : 0);
    const passou = app.agora() - s.agora;
    const p = s.pomodoro;
    if (p) {
      const correndo = !p.pendente && s.tipo === (p.fase === 'foco' ? 'estudo' : 'intervalo');
      $('[data-pomodoro]').textContent = p.pendente ? 'começa quando você clicar em estudar'
        : relogio(p.duracao_ms - p.decorrido_ms - (correndo ? passou : 0)) + ' restantes';
    }
    const volta = $('[data-volta]');
    if (volta) volta.textContent = relogio(s.desde + s.limite_do_intervalo_min * MIN - app.agora());
    $('[data-meta]').textContent = s.meta_ms == null ? '' : 'meta de ' + duracao(s.meta_ms);
    $('[data-hoje]').innerHTML = hojeEmNumeros(app.historico, app.agora(), app.eu.fuso_min);
    const m = Math.floor(app.agora() / MIN);
    if (m !== minuto) { minuto = m; desenharBlocos(); }
  }

  function desenharBlocos() {
    $('[data-blocos]').innerHTML = blocosDoPainel(app.historico, app.eu.plano, app.eu.materias, app.agora(), app.eu.fuso_min);
  }

  el.addEventListener('click', (e) => {
    const motivo = e.target.closest('[data-motivo]');
    if (motivo) return app.agir({ acao: 'motivo_da_pausa', motivo_id: motivo.dataset.motivo });
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    if (b.dataset.acao === 'intervalo') pedirIntervalo();
    else if (b.dataset.acao === 'encerrar') pedirEncerrar();
    else app.agir({ acao: b.dataset.acao });
  });
  el.addEventListener('change', (e) => {
    if (e.target.matches('[data-materia]')) app.agir({ acao: 'materia', materia_id: e.target.value });
  });

  const aoMudar = () => { minuto = -1; ticar(); };
  document.addEventListener('tique', ticar);
  document.addEventListener('sessao', aoMudar);
  ticar();
  return () => {
    document.removeEventListener('tique', ticar);
    document.removeEventListener('sessao', aoMudar);
  };
}
