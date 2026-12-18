// Os blocos do painel. O mesmo código desenha o seu painel e o que aparece no
// perfil de um amigo.
import * as S from './stats.js';
import { barras, barrasDeDias, barrasPorHora } from './graficos.js';
import { icone } from './ui.js';

export function nomesDasMaterias(materias) {
  const mapa = new Map(materias.map((m) => [m.id, m]));
  return (id) => mapa.get(id) || { nome: 'Sem matéria', cor: '#9aa0ab' };
}

const itensDeMateria = (ranking, materias) => {
  const de = nomesDasMaterias(materias);
  return ranking.map((r) => ({ rotulo: de(r.id).nome, valor: r.ms, texto: S.duracao(r.ms), cor: de(r.id).cor }));
};

export function hojeEmNumeros(segs, agora, fuso) {
  const de = S.inicioDoDia(agora, fuso), ate = de + S.DIA;
  const t = S.totaisEntre(segs, de, ate, agora);
  const d = S.disciplina(segs, de, ate, agora);
  const linha = (cor, nome, valor, alerta = false) =>
    `<li${alerta ? ' class="alerta"' : ''}><i class="amostra" style="background:${cor}"></i><span>${nome}</span><strong>${valor}</strong></li>`;
  return `<ul class="numeros">
    ${linha('var(--verde)', 'Estudado', S.duracao(t.estudo))}
    ${linha('var(--amarelo)', 'Pausas rápidas', `${t.pausas_rapidas}× · ${S.duracao(t.pausa_rapida)}`)}
    ${linha('var(--roxo)', 'Intervalos livres', `${t.intervalos}× · ${S.duracao(t.intervalo)}`)}
    ${d.pausas.acima ? linha('var(--vermelho)', 'Pausas acima do previsto', `${d.pausas.acima}× · +${S.duracao(d.pausas.excesso)}`, true) : ''}
    ${d.intervalos.lazer.qtd ? linha('var(--vermelho)', 'Lazer sem encerrar', `${d.intervalos.lazer.qtd}× · ${S.duracao(d.intervalos.lazer.ms)}`, true) : ''}
    ${linha('var(--tenue)', 'Encerrado', S.duracao(t.encerrado))}
  </ul>`;
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Atividade do último ano: uma coluna por semana (segunda a domingo), como no Studium. */
export function mapaDeAtividade(segs, agora, fuso) {
  const hoje = S.inicioDoDia(agora, fuso);
  const dow = (ms) => (new Date(ms + fuso * S.MIN).getUTCDay() + 6) % 7; // 0 = segunda
  const inicio = hoje - (52 * 7 + dow(hoje)) * S.DIA;
  const dias = [];
  for (let t = inicio; t <= hoje; t += S.DIA) dias.push({ t, ms: S.totaisEntre(segs, t, t + S.DIA, agora).estudo });
  const maior = Math.max(...dias.map((d) => d.ms), 1);
  const nivel = (ms) => (ms <= 0 ? 0 : Math.min(4, Math.ceil((ms / maior) * 4)));
  const comEstudo = dias.filter((d) => d.ms > 0).length;

  const celulas = dias.map((d) => {
    const data = new Date(d.t + fuso * S.MIN).toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: 'long', year: 'numeric' });
    return `<i class="n${nivel(d.ms)}${d.t === hoje ? ' hoje' : ''}" title="${data}: ${d.ms > 0 ? S.duracao(d.ms) : 'sem estudo'}"></i>`;
  }).join('');
  // Rótulos dos meses: no começo da coluna em que o mês muda.
  const meses = [];
  let ultimo = -1;
  for (let c = 0; c * 7 < dias.length; c++) {
    const m = new Date(dias[c * 7].t + fuso * S.MIN).getUTCMonth();
    if (m !== ultimo) { meses.push(`<span style="grid-column:${c + 1}">${MESES[m]}</span>`); ultimo = m; }
  }
  return `
    <header><h3>Atividade no último ano</h3></header>
    <div class="mapa-rolagem">
      <div class="mapa">
        <div class="mapa-meses">${meses.join('')}</div>
        <div class="mapa-dias"><span>Seg</span><span>Qua</span><span>Sex</span></div>
        <div class="mapa-celulas">${celulas}</div>
      </div>
    </div>
    <footer class="mapa-pe">
      <span class="apoio">${comEstudo} ${comEstudo === 1 ? 'dia' : 'dias'} com estudo nas últimas 52 semanas</span>
      <span class="legenda-mapa apoio">Menos <i class="n0"></i><i class="n1"></i><i class="n2"></i><i class="n3"></i><i class="n4"></i> Mais</span>
    </footer>`;
}

/** Os números que ficam na lateral do perfil: uma linha por dado. */
export function resumoEmLinhas(segs, plano, agora, fuso) {
  const serie = S.serieDiaria(segs, plano, 90, agora, fuso);
  const seq = S.sequencia(serie);
  const soma = (n) => serie.slice(-n).reduce((a, d) => a + d.estudo, 0);
  const dias = (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`;
  const linha = (r, v) => `<li><span>${r}</span><strong>${v}</strong></li>`;
  return `<ul class="numeros">
    ${linha('Hoje', S.duracao(soma(1)))}
    ${linha('Em 7 dias', S.duracao(soma(7)))}
    ${linha('Em 30 dias', S.duracao(soma(30)))}
    ${linha('Dias seguidos', dias(seq.atual))}
    ${linha('Melhor sequência', dias(seq.melhor))}
  </ul>`;
}

/** Tudo do painel, menos o cronômetro. Com `semResumo`, deixa de fora os três cartões do topo. */
export function blocosDoPainel(segs, plano, materias, agora, fuso, { semResumo = false } = {}) {
  const serie = S.serieDiaria(segs, plano, 90, agora, fuso);
  const ult7 = serie.slice(-7);
  const seq = S.sequencia(serie);
  const estudo7 = ult7.reduce((a, d) => a + d.estudo, 0);
  const comMeta7 = ult7.filter((d) => d.meta !== null);
  const hoje = S.inicioDoDia(agora, fuso), ate = hoje + S.DIA;
  const mes = S.porMateria(segs, hoje - 29 * S.DIA, ate, agora);
  const resumo = semResumo ? '' : `
    <section class="bloco c4 cartao">
      <span class="cartao-icone">${icone('chama', 22)}</span>
      <div><p class="rotulo">Sequência de metas</p>
      <p class="grande">${seq.atual} <small>${seq.atual === 1 ? 'dia' : 'dias'}</small></p>
      <p class="apoio">Melhor sequência: ${seq.melhor} ${seq.melhor === 1 ? 'dia' : 'dias'}</p></div>
    </section>
    <section class="bloco c4 cartao">
      <span class="cartao-icone">${icone('alvo', 22)}</span>
      <div><p class="rotulo">Últimos 7 dias</p>
      <p class="grande">${S.duracao(estudo7)}</p>
      <p class="apoio">${comMeta7.length ? `Meta batida em ${comMeta7.filter((d) => d.cumpriu).length} de ${comMeta7.length} dias de estudo` : 'Sem dias de estudo no período'}</p></div>
    </section>
    <section class="bloco c4 cartao">
      <span class="cartao-icone">${icone('relogio', 22)}</span>
      <div><p class="rotulo">Últimos 30 dias</p>
      <p class="grande">${S.duracao(serie.slice(-30).reduce((a, d) => a + d.estudo, 0))}</p>
      <p class="apoio">Tempo total de estudo</p></div>
    </section>`;
  return `${resumo}
    <section class="bloco c6">
      <header><h3>Por matéria · hoje</h3></header>
      ${barras(itensDeMateria(S.porMateria(segs, hoje, ate, agora), materias), 'Nada estudado hoje ainda.')}
    </section>
    <section class="bloco c6">
      <header><h3>Por matéria · 30 dias</h3></header>
      ${barras(itensDeMateria(mes, materias), 'Nada estudado nos últimos 30 dias.')}
    </section>
    <section class="bloco c8">
      <header><h3>Estudo nos últimos 14 dias</h3></header>
      ${barrasDeDias(serie.slice(-14), fuso)}
    </section>
    <section class="bloco c4">
      <header><h3>Quando estuda</h3><span class="apoio">30 dias</span></header>
      ${barrasPorHora(S.porHora(segs, hoje - 29 * S.DIA, ate, agora, fuso))}
    </section>`;
}
