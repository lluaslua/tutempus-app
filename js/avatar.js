import { esc } from './ui.js';
// Os personagens da sala de estudos, desenhados em SVG: sentados na mesa com a
// luminária acesa quando estudam, parados quando só estão online e uma mesa
// vazia quando estão offline.

export const PELES = ['#f6d3bd', '#eab896', '#d39a70', '#a96f4b', '#7a4a2e'];
export const CORES_DO_CABELO = ['#1f1a17', '#5b3a22', '#a5642a', '#e0b25c', '#b03a2e', '#c9ccd3', '#5662c9'];
export const ROUPAS = ['#2f9e6b', '#e8813a', '#4b73d9', '#c94f7c', '#8b5fd3', '#d8a520', '#3f4756'];
export const CABELOS = [
  // curto
  '<path d="M38 36c-2-14 6-22 22-22s24 8 22 22c-4-8-10-11-22-11s-18 3-22 11Z"/>',
  // longo
  '<path d="M36 62V34c0-14 9-21 24-21s24 7 24 21v28H74V38c-5 0-18-4-22-10-2 5-4 8-6 10v24Z"/>',
  // cacheado
  '<g><circle cx="40" cy="30" r="10"/><circle cx="51" cy="21" r="11"/><circle cx="66" cy="20" r="11"/><circle cx="79" cy="29" r="10"/></g>',
  // coque
  '<g><circle cx="60" cy="11" r="10"/><path d="M38 37c-2-14 6-22 22-22s24 8 22 22c-4-9-10-13-22-13s-18 4-22 13Z"/></g>',
  // boné
  '<path d="M37 33c0-13 9-20 23-20s23 7 23 20h13v6H37Z"/>',
];

function normalizar(a = {}) {
  const i = (v, lista) => lista[(Number(v) || 0) % lista.length];
  return {
    pele: i(a.pele, PELES), cabelo: i(a.cabelo, CABELOS),
    corDoCabelo: i(a.cor_do_cabelo, CORES_DO_CABELO), roupa: i(a.roupa, ROUPAS),
  };
}

function pessoa(a, olhando) {
  const y = olhando ? 3 : 0;
  return `
    <path d="M28 96c0-20 12-31 32-31s32 11 32 31Z" fill="${a.roupa}"/>
    <rect x="53" y="54" width="14" height="16" rx="6" fill="${a.pele}"/>
    <ellipse cx="60" cy="40" rx="22" ry="23" fill="${a.pele}"/>
    <g fill="${a.corDoCabelo}">${a.cabelo}</g>
    ${olhando
    ? `<path d="M48 ${43 + y}q4 3 8 0M64 ${43 + y}q4 3 8 0" fill="none" stroke="#2b211c" stroke-width="2.4" stroke-linecap="round"/>`
    : '<circle cx="52" cy="43" r="2.8" fill="#2b211c"/><circle cx="68" cy="43" r="2.8" fill="#2b211c"/>'}
    <path d="M54 ${52 + y}q6 4 12 0" fill="none" stroke="#2b211c" stroke-width="2.2" stroke-linecap="round"/>`;
}

/** A mesa de alguém na sala. `status`: estudando | online | offline. */
export function mesa(avatar, status) {
  const a = normalizar(avatar);
  if (status === 'offline') {
    return `<svg class="mesa" viewBox="0 0 140 130" aria-hidden="true">
      <g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".38">
        <path d="M50 88V60a8 8 0 0 1 8-8h24a8 8 0 0 1 8 8v28"/>
        <path d="M14 90h112M24 90v34M116 90v34"/>
        <path d="M108 90V66l-12-10M88 50l14 0-4 12h-14Z"/>
      </g>
    </svg>`;
  }
  const acesa = status === 'estudando';
  return `<svg class="mesa" viewBox="0 0 140 130" aria-hidden="true">
    ${acesa ? '<ellipse class="brilho" cx="72" cy="60" rx="66" ry="56" fill="#f59e3b" opacity=".16"/><path d="M104 52 62 90h60Z" fill="#ffc35c" opacity=".28"/>' : ''}
    <g transform="translate(10 0)"${acesa ? ' class="respira"' : ''}>${pessoa(a, acesa)}</g>
    <rect x="10" y="88" width="120" height="9" rx="4" fill="${acesa ? '#c9824a' : '#8a8f9c'}"/>
    <path d="M24 97v27M116 97v27" stroke="${acesa ? '#9c6034' : '#6b707d'}" stroke-width="6" stroke-linecap="round"/>
    ${acesa ? `<path d="M46 87l22-6 22 6Z" fill="#fff7e8"/><path d="M68 81v6" stroke="#d9c9ac" stroke-width="2"/>` : ''}
    <path d="M116 88V60l-10-10" fill="none" stroke="${acesa ? '#e8813a' : '#8a8f9c'}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M94 42h20l-5 14H92Z" fill="${acesa ? '#e8813a' : '#8a8f9c'}"/>
  </svg>`;
}

/** Só o rosto, para listas e perfil. */
export function rosto(avatar, tam = 40) {
  return `<svg class="rosto" width="${tam}" height="${tam}" viewBox="20 0 80 92" aria-hidden="true">${pessoa(normalizar(avatar), false)}</svg>`;
}

/** A foto da pessoa, ou o personagem dela se não tiver foto. */
export function face(p, tam = 40) {
  if (p.foto) return `<img class="rosto" src="${esc(p.foto)}" width="${tam}" height="${tam}" alt="">`;
  return rosto(p.avatar, tam);
}
