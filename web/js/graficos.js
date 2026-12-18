// Gráficos simples em HTML/SVG, sem biblioteca.
import { dataCurta, duracao, SIGLAS } from './stats.js';
import { esc } from './ui.js';

export function anel(progresso, cor, dentro) {
  const r = 88, c = 2 * Math.PI * r;
  return `<div class="anel">
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="${r}" fill="none" stroke="var(--trilho)" stroke-width="12"/>
      <circle data-anel cx="100" cy="100" r="${r}" fill="none" stroke="${cor}" stroke-width="12" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, progresso))}"
        transform="rotate(-90 100 100)" ${progresso <= 0 ? 'opacity="0"' : ''}/>
    </svg>
    <div class="anel-dentro">${dentro}</div>
  </div>`;
}

export function barrasDeDias(serie, fuso) {
  const teto = Math.max(1, ...serie.map((d) => Math.max(d.estudo, d.meta || 0)));
  const passo = Math.ceil(serie.length / 10);
  return `<div class="dias${serie.length > 45 ? ' densos' : ''}">${serie.map((d, i) => `
    <div class="dia" title="${SIGLAS[d.semana]} ${dataCurta(d.inicio, fuso)} · ${duracao(d.estudo)}${d.meta ? ' · meta ' + duracao(d.meta) : ''}">
      <div class="dia-barra">
        ${d.meta ? `<span class="dia-meta" style="bottom:${(d.meta / teto) * 100}%"></span>` : ''}
        <i class="${d.cumpriu ? 'ok' : ''}" style="height:${(d.estudo / teto) * 100}%"></i>
      </div>
      <small>${(serie.length - 1 - i) % passo === 0 ? dataCurta(d.inicio, fuso) : '&nbsp;'}</small>
    </div>`).join('')}</div>`;
}

export function barrasPorHora(horas) {
  const teto = Math.max(1, ...horas);
  return `<div class="horas">${horas.map((ms, h) => `
    <div class="hora" title="${h}h · ${duracao(ms)}">
      <div class="dia-barra"><i style="height:${(ms / teto) * 100}%"></i></div>
      <small>${h % 6 === 0 ? h + 'h' : '&nbsp;'}</small>
    </div>`).join('')}</div>`;
}

/** itens: { rotulo, valor, texto, cor? } */
export function barras(itens, vazio = 'Nada por aqui ainda.') {
  if (!itens.length) return `<p class="apoio">${esc(vazio)}</p>`;
  const teto = Math.max(1, ...itens.map((i) => i.valor));
  return `<ul class="barras">${itens.map((i) => `
    <li>
      <div><span>${esc(i.rotulo)}</span><span class="apoio">${esc(i.texto)}</span></div>
      <div class="trilho"><i style="width:${(i.valor / teto) * 100}%;${i.cor ? 'background:' + esc(i.cor) : ''}"></i></div>
    </li>`).join('')}</ul>`;
}
