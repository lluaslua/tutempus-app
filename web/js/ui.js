// Peças pequenas de interface usadas pelas telas: HTML seguro, ícones, avisos e diálogos.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const TRACOS = {
  olho: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  olhoFechado: '<path d="M2 9s3.5 6 10 6 10-6 10-6M12 15v3M6.5 13.5 5 16M17.5 13.5 19 16"/>',
  seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4Z"/><circle cx="12" cy="13" r="3.5"/>',
  cadeado: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  contraste: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  pontos: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  direita: '<path d="m9 6 6 6-6 6"/>',
  painel: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  sala: '<path d="M3 10h18M5 10v10M19 10v10"/><path d="M8 10V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V10"/>',
  amigos: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M17.5 14a6.5 6.5 0 0 1 4 6"/>',
  plano: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  relatorios: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  ajustes: '<path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h10M18 18h2"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
  play: '<path d="M7 4.5v15l12-7.5Z"/>',
  pausa: '<path d="M8 5v14M16 5v14"/>',
  cafe: '<path d="M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6ZM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 2.5v3M12 2.5v3"/>',
  parar: '<rect x="5" y="5" width="14" height="14" rx="2.5"/>',
  chama: '<path d="M12 22a7 7 0 0 0 7-7c0-5-5-8-6-13-3 2.5-4 5-3.5 8C8 9.500 7.500 8 7.500 8 6 10 5 12.5 5 15a7 7 0 0 0 7 7Z"/>',
  alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sair: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  livro: '<path d="M5 4h11a2 2 0 0 1 2 2v14H8a3 3 0 0 1-3-3V4z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',
};
export const icone = (nome, tam = 20) =>
  `<svg class="icone" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRACOS[nome]}</svg>`;

// ---- esqueletos de carregamento: a forma da tela, com brilho, no lugar de "Carregando…" ----
const L = (cls = '') => `<i class="esq esq-linha ${cls}"></i>`;
const bloco = (cols, miolo) => `<section class="bloco ${cols}">${miolo}</section>`;

/** A moldura inteira (barra lateral + conteúdo) enquanto o app busca os seus dados. */
export const esqueletoApp = () => `
  <div class="esq-app" role="status" aria-busy="true" aria-label="Carregando">
    <aside class="lateral">
      <span class="marca"><img src="assets/marca.svg" alt="" width="30" height="30"><span>Tu Tempus</span></span>
      <div class="esq-nav">${[0, 1, 2, 3, 4].map(() => `<div class="esq-item"><i class="esq esq-icone"></i>${L('medio')}</div>`).join('')}</div>
      <div class="rodape">
        <div class="mini esq-mini">${L('curta')}${L('grande')}${L('curta')}</div>
        <div class="esq-conta"><i class="esq esq-rosto"></i><div>${L('medio')}${L('curta')}</div></div>
      </div>
    </aside>
    <main>
      <div class="esq-cabecalho">${L('titulo')}${L('curta')}</div>
      <div class="grade">
        ${bloco('c4', `${L('curta')}${L('grande')}${L('medio')}`)}
        ${bloco('c4', `${L('curta')}${L('grande')}${L('medio')}`)}
        ${bloco('c4', `${L('curta')}${L('grande')}${L('medio')}`)}
        ${bloco('c8', `${L('medio')}<i class="esq esq-grafico"></i>`)}
        ${bloco('c4', `${L('medio')}${L('')}${L('')}${L('')}`)}
      </div>
    </main>
  </div>`;

/** As mesas da sala de estudos. */
export const esqueletoMesas = (n = 6) => Array.from({ length: n }, () =>
  `<div class="esq-mesa"><i class="esq esq-rosto grande"></i>${L('medio')}${L('curta')}</div>`).join('');

/** Linhas de uma lista (ranking, pedidos). */
export const esqueletoLista = (n = 4) => Array.from({ length: n }, () =>
  `<li class="esq-linha-lista"><i class="esq esq-rosto"></i><div>${L('medio')}${L('curta')}</div>${L('curta fim')}</li>`).join('');

/** O perfil: identidade e números à esquerda, mapa e gráficos à direita. */
export const esqueletoPerfil = () => `
  <div class="perfil" role="status" aria-busy="true" aria-label="Carregando">
    <aside class="perfil-lateral">
      ${bloco('identidade', `<i class="esq esq-rosto enorme"></i>${L('titulo')}${L('medio')}<i class="esq esq-caixa"></i>`)}
      ${bloco('', `${L('')}${L('')}${L('')}${L('')}${L('')}`)}
    </aside>
    <div class="perfil-principal"><div class="grade">
      ${bloco('c12', `${L('medio')}<i class="esq esq-grafico"></i>`)}
      ${bloco('c12', `${L('medio')}${L('')}${L('')}${L('')}`)}
      ${bloco('c6', `${L('medio')}${L('')}${L('')}`)}
      ${bloco('c6', `${L('medio')}${L('')}${L('')}`)}
    </div></div>
  </div>`;

export function avisar(texto, erro = false) {
  document.querySelector('.aviso-flutuante')?.remove();
  const el = document.createElement('div');
  el.className = 'aviso-flutuante' + (erro ? ' erro' : '');
  el.setAttribute('role', 'status');
  el.textContent = texto;
  document.body.append(el);
  setTimeout(() => el.remove(), erro ? 5500 : 3000);
}

/** Abre um diálogo modal com o HTML dado. Devolve o elemento <dialog>. */
export function dialogo(titulo, html) {
  document.querySelectorAll('dialog.dialogo').forEach((d) => d.remove());
  const d = document.createElement('dialog');
  d.className = 'dialogo';
  d.innerHTML = `<h3>${esc(titulo)}</h3>${html}`;
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-fechar]')) d.close();
  });
  document.body.append(d);
  d.showModal();
  return d;
}

export function confirmar(titulo, texto, botao) {
  return new Promise((resolve) => {
    const d = dialogo(titulo, `<p class="apoio">${esc(texto)}</p>
      <div class="dialogo-acoes"><button data-fechar>Cancelar</button><button class="perigo" data-ok>${esc(botao)}</button></div>`);
    let ok = false;
    d.querySelector('[data-ok]').onclick = () => { ok = true; d.close(); };
    d.addEventListener('close', () => resolve(ok));
  });
}
