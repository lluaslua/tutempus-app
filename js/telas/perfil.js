// O perfil: o seu ou o de outra pessoa. Para amigos, traz o painel inteiro e a
// comparação com você.
import { app } from '../app.js';
import { pedir } from '../api.js';
import { face } from '../avatar.js';
import { blocosDoPainel, hojeEmNumeros, mapaDeAtividade, resumoEmLinhas } from '../dashboard.js';
import * as S from '../stats.js';
import { avisar, esc } from '../ui.js';

const ROTULOS = { estudando: 'Estudando agora', online: 'Online', offline: 'Offline' };

function comparacao(dele) {
  const meu = S.serieDiaria(app.historico, app.eu.plano, 30, app.agora(), app.eu.fuso_min);
  const outro = S.serieDiaria(dele.segmentos, dele.plano, 30, dele.agora, dele.fuso_min);
  const soma = (serie, n) => serie.slice(-n).reduce((a, d) => a + d.estudo, 0);
  const linha = (rotulo, a, b) => {
    const teto = Math.max(1, a, b);
    return `<div class="versus">
      <p class="rotulo">${rotulo}</p>
      <div><span>Você</span><div class="trilho"><i style="width:${(a / teto) * 100}%"></i></div><b>${S.duracao(a)}</b></div>
      <div><span>${esc(dele.nome)}</span><div class="trilho outro"><i style="width:${(b / teto) * 100}%"></i></div><b>${S.duracao(b)}</b></div>
    </div>`;
  };
  return `<section class="bloco c12">
    <header><h3>Você × ${esc(dele.nome)}</h3></header>
    <div class="versus-grade">
      ${linha('Hoje', soma(meu, 1), soma(outro, 1))}
      ${linha('Últimos 7 dias', soma(meu, 7), soma(outro, 7))}
      ${linha('Últimos 30 dias', soma(meu, 30), soma(outro, 30))}
    </div>
  </section>`;
}

/** Coluna da esquerda, de baixo da identidade: os números em linhas. */
function resumoLateral(p) {
  if (p.segmentos) return resumoEmLinhas(p.segmentos, p.plano, p.agora, p.fuso_min);
  if (p.totais) {
    const l = (r, ms) => `<li><span>${r}</span><strong>${S.duracao(ms)}</strong></li>`;
    return `<ul class="numeros">${l('Hoje', p.totais.hoje_ms)}${l('Em 7 dias', p.totais.semana_ms)}${l('Em 30 dias', p.totais.mes_ms)}</ul>`;
  }
  return '<p class="apoio">Os números desta pessoa só aparecem para os amigos.</p>';
}

/** Coluna da direita: o mapa de atividade e os gráficos. */
function corpo(p) {
  if (!p.segmentos) {
    return `<section class="bloco"><p class="apoio">${p.totais
      ? 'Os gráficos e o mapa de atividade desta pessoa só aparecem para os amigos.'
      : 'O painel de estudos desta pessoa só aparece para os amigos.'}</p></section>`;
  }
  return `<div class="grade">
    <section class="bloco c12 mapa-bloco">${mapaDeAtividade(p.segmentos, p.agora, p.fuso_min)}</section>
    ${p.relacao === 'amigos' ? comparacao(p) : ''}
    <section class="bloco c12"><header><h3>Hoje</h3></header>${hojeEmNumeros(p.segmentos, p.agora, p.fuso_min)}</section>
    ${blocosDoPainel(p.segmentos, p.plano, p.materias, p.agora, p.fuso_min, { semResumo: true })}
  </div>`;
}

export function telaPerfil(el, param) {
  const quem = param || app.eu.usuario;
  el.innerHTML = '<p class="apoio">Carregando…</p>';

  async function carregar() {
    let p;
    try {
      p = await pedir('GET', '/perfis/' + encodeURIComponent(quem));
    } catch (e) {
      el.innerHTML = `<p class="apoio">${esc(e.message)}</p>`;
      return;
    }
    if (!el.isConnected) return;
    const souEu = p.relacao === 'eu';
    const acao = {
      eu: '<button class="primario" data-editar>Editar perfil</button>',
      nenhuma: '<button class="primario" data-adicionar>Adicionar amigo</button>',
      recebido: '<button class="primario" data-adicionar>Aceitar pedido</button>',
      enviado: '<span class="chip-fixo">Pedido enviado</span>',
      amigos: '<span class="chip-fixo">Amigos</span>',
    }[p.relacao];
    const desde = new Date(p.criado_em).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const agoraTexto = p.status
      ? `<i class="ponto ${p.status}"></i>${ROTULOS[p.status]}${p.materia_agora ? ' · ' + esc(p.materia_agora.nome) : ''}`
      : '';
    el.innerHTML = `
      <div class="perfil">
        <aside class="perfil-lateral">
          <section class="bloco identidade">
            ${face(p, 84)}
            <div class="identidade-texto">
              <h2>${esc(p.nome)}</h2>
              <p class="apoio">${souEu ? esc(app.eu.email) : '@' + esc(p.usuario)}</p>
              ${souEu ? `<p class="apoio">${app.eu.publico ? 'Perfil público' : 'Perfil privado'} · @${esc(p.usuario)}</p>` : ''}
            </div>
            <div class="miolo-cartao">
              <p class="rotulo">${agoraTexto ? 'Agora' : 'Sobre'}</p>
              ${agoraTexto ? `<p class="destaque">${agoraTexto}</p>` : ''}
              ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ''}
              <p class="apoio">No Tu Tempus desde ${desde}</p>
            </div>
            ${acao}
          </section>
          <section class="bloco">${resumoLateral(p)}</section>
        </aside>
        <div class="perfil-principal">${corpo(p)}</div>
      </div>`;
    // Em janela estreita o mapa rola; abre na semana de hoje, que é a que importa.
    const rolagem = el.querySelector('.mapa-rolagem');
    if (rolagem) rolagem.scrollLeft = rolagem.scrollWidth;
  }

  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-editar]')) return app.configuracoes();
    if (e.target.closest('[data-adicionar]')) {
      try {
        const r = await pedir('POST', '/amigos/' + encodeURIComponent(quem));
        avisar(r.relacao === 'amigos' ? 'Agora vocês são amigos!' : 'Pedido enviado.');
        app.recarregarSessao();
        carregar();
      } catch (err) {
        avisar(err.message, true);
      }
    }
  });
  carregar();
  const intervalo = setInterval(() => { if (!document.hidden) carregar(); }, 60_000);
  return () => clearInterval(intervalo);
}
