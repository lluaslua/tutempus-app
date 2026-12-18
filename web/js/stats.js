// Tudo que o painel e os relatórios mostram, calculado a partir dos trechos.
// É o mesmo cálculo do Tu Tempus offline (dominio/estatisticas.rs). O `fuso` é em
// minutos a leste de UTC e é o de quem estudou, para o dia virar na hora certa.

export const MIN = 60_000;
export const HORA = 60 * MIN;
export const DIA = 24 * HORA;

export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const SIGLAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const inicioDoDia = (ms, fuso) => Math.floor((ms + fuso * MIN) / DIA) * DIA - fuso * MIN;
const diaDaSemana = (ms, fuso) => new Date(ms + fuso * MIN).getUTCDay();
export const dataCurta = (ms, fuso) => {
  const d = new Date(ms + fuso * MIN);
  return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0');
};

export function relogio(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const p = (n) => String(n).padStart(2, '0');
  return `${p(Math.floor(t / 3600))}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}`;
}

export function duracao(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  if (t < 60) return t + 's';
  const min = Math.floor(t / 60);
  if (min < 60) return min + 'min';
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h}h ${String(m).padStart(2, '0')}min` : h + 'h';
}

export function totaisEntre(segs, de, ate, agora) {
  const t = { estudo: 0, pausa_rapida: 0, intervalo: 0, encerrado: 0, pausas_rapidas: 0, intervalos: 0 };
  for (const s of segs) {
    const ms = Math.min(s.fim ?? agora, ate) - Math.max(s.inicio, de);
    if (ms > 0) t[s.tipo] += ms;
    if (s.inicio >= de && s.inicio < ate) {
      if (s.tipo === 'pausa_rapida') t.pausas_rapidas++;
      if (s.tipo === 'intervalo') t.intervalos++;
    }
  }
  return t;
}

export function serieDiaria(segs, plano, dias, agora, fuso) {
  const hoje = inicioDoDia(agora, fuso);
  const primeiroUso = segs.length ? inicioDoDia(Math.min(...segs.map((s) => s.inicio)), fuso) : null;
  const serie = [];
  for (let i = dias - 1; i >= 0; i--) {
    const inicio = hoje - i * DIA;
    const t = totaisEntre(segs, inicio, inicio + DIA, agora);
    const d = disciplina(segs, inicio, inicio + DIA, agora);
    const antesDoUso = primeiroUso === null || inicio < primeiroUso;
    const p = plano[diaDaSemana(inicio, fuso)];
    const meta = !antesDoUso && p?.ativo && p.meta_min > 0 ? p.meta_min * MIN : null;
    serie.push({
      inicio, ...t, meta, antesDoUso,
      semana: diaDaSemana(inicio, fuso),
      ehHoje: i === 0,
      cumpriu: meta === null ? null : t.estudo >= meta,
      faltou: meta === null ? 0 : Math.max(0, meta - t.estudo),
      excesso: d.pausas.excesso,
      lazerQtd: d.intervalos.lazer.qtd,
      lazerMs: d.intervalos.lazer.ms,
      encerrouAntes: d.encerramentos.antecipados > 0,
    });
  }
  return serie;
}

export function sequencia(serie) {
  let atual = 0, melhor = 0;
  for (const d of serie) {
    if (d.cumpriu === null) continue;
    if (d.cumpriu) melhor = Math.max(melhor, ++atual);
    else if (!d.ehHoje) atual = 0;
  }
  return { atual, melhor };
}

export function resumoDePausas(segs, tipo, de, ate, agora) {
  const r = { qtd: 0, ms: 0, maior: 0, media: 0 };
  for (const s of segs) {
    if (s.tipo !== tipo || s.inicio < de || s.inicio >= ate) continue;
    const dur = (s.fim ?? agora) - s.inicio;
    r.qtd++;
    r.ms += dur;
    r.maior = Math.max(r.maior, dur);
  }
  r.media = r.qtd ? r.ms / r.qtd : 0;
  return r;
}

export function porMateria(segs, de, ate, agora) {
  const mapa = new Map();
  for (const s of segs) {
    if (s.tipo !== 'estudo') continue;
    const ms = Math.min(s.fim ?? agora, ate) - Math.max(s.inicio, de);
    if (ms > 0) mapa.set(s.materia_id, (mapa.get(s.materia_id) || 0) + ms);
  }
  return [...mapa].map(([id, ms]) => ({ id, ms })).sort((a, b) => b.ms - a.ms);
}

export function porHora(segs, de, ate, agora, fuso) {
  const horas = new Array(24).fill(0);
  for (const s of segs) {
    if (s.tipo !== 'estudo') continue;
    let c = Math.max(s.inicio, de);
    const fim = Math.min(s.fim ?? agora, ate);
    while (c < fim) {
      const local = c + fuso * MIN;
      const corte = Math.min(fim, (Math.floor(local / HORA) + 1) * HORA - fuso * MIN);
      horas[new Date(local).getUTCHours()] += corte - c;
      c = corte;
    }
  }
  return horas;
}

export function porDiaDaSemana(serie) {
  return [1, 2, 3, 4, 5, 6, 0].map((dia) => {
    const dias = serie.filter((d) => d.semana === dia && !d.antesDoUso);
    const total = dias.reduce((a, d) => a + d.estudo, 0);
    return { dia, media: dias.length ? total / dias.length : 0 };
  });
}

export function disciplina(segs, de, ate, agora) {
  const pausas = { qtd: 0, comPrevisao: 0, dentro: 0, acima: 0, excesso: 0, semMotivo: 0 };
  const intervalos = {
    necessidade: { qtd: 0, ms: 0 }, lazer: { qtd: 0, ms: 0 },
    pomodoro: { qtd: 0, ms: 0 }, outros: { qtd: 0, ms: 0 },
  };
  const encerramentos = { antecipados: 0, cumpridos: 0, porCodigo: {} };
  for (const s of segs) {
    if (s.inicio < de || s.inicio >= ate) continue;
    const dur = Math.max(0, (s.fim ?? agora) - s.inicio);
    if (s.tipo === 'pausa_rapida') {
      pausas.qtd++;
      if (s.tolerancia_ms == null) { pausas.semMotivo++; continue; }
      pausas.comPrevisao++;
      const excesso = Math.max(0, dur - s.tolerancia_ms);
      if (excesso > 0) { pausas.acima++; pausas.excesso += excesso; } else pausas.dentro++;
    } else if (s.tipo === 'intervalo') {
      const alvo = intervalos[s.categoria] ?? intervalos.outros;
      alvo.qtd++;
      alvo.ms += dur;
    } else if (s.tipo === 'encerrado') {
      if (s.categoria === 'antecipado') {
        encerramentos.antecipados++;
        const c = s.motivo_codigo || 'outro';
        encerramentos.porCodigo[c] = (encerramentos.porCodigo[c] || 0) + 1;
      } else if (s.categoria === 'cumprido') encerramentos.cumpridos++;
    }
  }
  return { pausas, intervalos, encerramentos };
}

export function resumir(serie, segs, agora) {
  const de = serie[0].inicio, ate = serie[serie.length - 1].inicio + DIA;
  const comMeta = serie.filter((d) => d.meta !== null);
  const cumpridos = comMeta.filter((d) => d.cumpriu).length;
  const estudo = serie.reduce((a, d) => a + d.estudo, 0);
  const comEstudo = serie.filter((d) => d.estudo > 0);
  return {
    de, ate, estudo, cumpridos,
    diasDeMeta: comMeta.length,
    taxa: comMeta.length ? cumpridos / comMeta.length : null,
    faltou: comMeta.filter((d) => !d.ehHoje).reduce((a, d) => a + d.faltou, 0),
    media: comEstudo.length ? estudo / comEstudo.length : 0,
    melhorDia: comEstudo.reduce((m, d) => (!m || d.estudo > m.estudo ? d : m), null),
    pausasRapidas: resumoDePausas(segs, 'pausa_rapida', de, ate, agora),
    intervalos: resumoDePausas(segs, 'intervalo', de, ate, agora),
  };
}
