// A janela de configurações: abas à esquerda (Perfil, Estudo, Segurança, Aparência).
import { app } from './app.js';
import * as api from './api.js';
import { rosto, CABELOS, CORES_DO_CABELO, PELES, ROUPAS } from './avatar.js';
import { TEMAS, aplicarTema, temaSalvo } from './tema.js';
import { avisar, dialogo, esc, icone } from './ui.js';

const ABAS = [
  ['perfil', 'Perfil', 'perfil', 'Foto, apelido e o seu personagem na sala'],
  ['estudo', 'Estudo', 'relogio', 'Pomodoro, intervalo e motivos de pausa'],
  ['seguranca', 'Segurança', 'cadeado', 'E-mail e senha da sua conta'],
  ['aparencia', 'Aparência', 'contraste', 'O tema do app neste dispositivo'],
];
const PREDEFINICOES = [['Clássico 25/5', 25, 5, 15, 4], ['Foco longo 50/10', 50, 10, 30, 3], ['Leve 15/3', 15, 3, 10, 4]];

/** Recorta a imagem num quadrado e reduz, para caber no banco. */
async function reduzir(arquivo) {
  const img = await createImageBitmap(arquivo);
  const lado = Math.min(img.width, img.height);
  const tela = document.createElement('canvas');
  tela.width = tela.height = 256;
  const c = tela.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 256, 256);
  c.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 256, 256);
  return tela.toDataURL('image/jpeg', 0.82);
}

function abaPerfil() {
  const eu = app.eu;
  const escolha = { pele: 0, cabelo: 0, cor_do_cabelo: 0, roupa: 0, ...eu.avatar };
  const bolinhas = (campo, cores) => cores.map((c, i) =>
    `<button type="button" class="bolinha" style="background:${c}" data-campo="${campo}" data-valor="${i}" aria-pressed="${escolha[campo] === i}" aria-label="Opção ${i + 1}"></button>`).join('');
  return `
    <section class="bloco">
      <h3>Seu perfil</h3>
      <div class="linha-foto">
        <label class="foto-botao" title="Trocar foto">
          ${eu.foto ? `<img src="${esc(eu.foto)}" alt="">` : ''}
          <span class="foto-camera">${icone('camera', 26)}</span>
          <input type="file" accept="image/*" data-foto aria-label="Trocar foto">
        </label>
        <form class="campo-salvar" data-form="apelido">
          <label class="campo"><span>Apelido</span>
            <input name="usuario" required pattern="[a-z0-9_]{3,20}" value="${esc(eu.usuario)}" autocapitalize="none" spellcheck="false"></label>
          <button class="primario">Salvar</button>
        </form>
      </div>
      ${eu.foto ? '<div><button class="discreto" data-tirar-foto>Remover foto</button></div>' : ''}
      <hr>
      <label class="interruptor alto"><input type="checkbox" data-publico ${eu.publico ? 'checked' : ''}>
        <span><b>Perfil público</b><small>Quem não é seu amigo vê só o seu tempo de estudo de hoje, 7 e 30 dias.</small></span></label>
    </section>
    <section class="bloco">
      <h3>Seu personagem</h3>
      <div class="personagem">
        <div data-previa>${rosto(escolha, 120)}</div>
        <div class="personagem-opcoes">
          <p class="rotulo">Pele</p><div class="bolinhas">${bolinhas('pele', PELES)}</div>
          <p class="rotulo">Cabelo</p><div class="bolinhas">${CABELOS.map((_, i) => `<button type="button" class="opcao-rosto" data-campo="cabelo" data-valor="${i}" aria-pressed="${escolha.cabelo === i}" aria-label="Cabelo ${i + 1}">${rosto({ ...escolha, cabelo: i }, 40)}</button>`).join('')}</div>
          <p class="rotulo">Cor do cabelo</p><div class="bolinhas">${bolinhas('cor_do_cabelo', CORES_DO_CABELO)}</div>
          <p class="rotulo">Roupa</p><div class="bolinhas">${bolinhas('roupa', ROUPAS)}</div>
        </div>
      </div>
    </section>
    <section class="bloco">
      <h3>Bio</h3>
      <form data-form="bio">
        <label class="campo"><textarea name="bio" maxlength="200" rows="3" placeholder="Estudando para o quê?" aria-label="Bio">${esc(eu.bio)}</textarea></label>
        <button class="primario">Salvar bio</button>
      </form>
    </section>`;
}

function abaEstudo() {
  const c = app.eu.config, p = c.pomodoro;
  const num = (nome, rotulo, valor, min, max) =>
    `<label class="campo"><span>${rotulo}</span><input type="number" name="${nome}" value="${valor}" min="${min}" max="${max}" required></label>`;
  return `
    <section class="bloco">
      <h3>Pomodoro e intervalo</h3>
      <form data-form="estudo">
        <label class="interruptor"><input type="checkbox" name="ativo" ${p.ativo ? 'checked' : ''}><span>Usar o método Pomodoro</span></label>
        <div class="predefinicoes">${PREDEFINICOES.map(([n], i) => `<button type="button" data-predefinicao="${i}">${n}</button>`).join('')}</div>
        <div class="campos">
          ${num('foco_min', 'Foco (min)', p.foco_min, 1, 240)}
          ${num('pausa_curta_min', 'Pausa curta (min)', p.pausa_curta_min, 1, 120)}
          ${num('pausa_longa_min', 'Pausa longa (min)', p.pausa_longa_min, 1, 240)}
          ${num('ciclos_ate_longa', 'Focos até a pausa longa', p.ciclos_ate_longa, 1, 12)}
        </div>
        <label class="interruptor"><input type="checkbox" name="voltar" ${p.voltar_ao_foco_sozinho ? 'checked' : ''}><span>Voltar ao foco sozinho quando a pausa acabar</span></label>
        ${num('limite', 'Sem Pomodoro, o intervalo livre acaba sozinho depois de (min, 0 = nunca)', c.limite_do_intervalo_min, 0, 240)}
        <button class="primario">Salvar</button>
      </form>
    </section>
    <section class="bloco">
      <h3>Motivos de pausa rápida</h3>
      ${app.eu.motivos.length ? `<ul class="materias">${app.eu.motivos.map((m) => `
        <li><span class="cresce">${esc(m.nome)} <span class="apoio">· ${m.minutos} min</span></span>
          <button class="discreto" data-tirar-motivo="${esc(m.id)}">Remover</button></li>`).join('')}</ul>` : ''}
      <form data-form="motivo"><div class="linha-nova">
        <input name="nome" placeholder="Novo motivo (ex.: Lanche)" required maxlength="60">
        <label class="com-unidade"><input type="number" name="minutos" value="5" min="0" max="120" required aria-label="Tempo previsto"><span>min</span></label>
        <button>Adicionar</button>
      </div></form>
    </section>`;
}

function abaSeguranca() {
  return `
    <section class="bloco">
      <h3>E-mail</h3>
      <form data-form="email">
        <label class="campo"><span>E-mail</span><input type="email" name="email" required value="${esc(app.eu.email)}" autocomplete="email"></label>
        <div class="linha-nova">
          <button type="button" class="discreto" data-codigo-email>Enviar código ao novo e-mail</button>
        </div>
        <label class="campo"><span>Código recebido no novo e-mail</span><input name="codigo" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required autocomplete="one-time-code"></label>
        <label class="campo"><span>Senha atual</span><input type="password" name="atual" required autocomplete="current-password"></label>
        <button class="primario">Trocar e-mail</button>
      </form>
    </section>
    <section class="bloco">
      <h3>Senha</h3>
      <form data-form="senha">
        <label class="campo"><span>Senha atual</span><input type="password" name="atual" required autocomplete="current-password"></label>
        <label class="campo"><span>Senha nova</span><input type="password" name="nova" required minlength="10" maxlength="128" autocomplete="new-password"><small>De 10 a 128 caracteres.</small></label>
        <button class="primario">Trocar senha</button>
      </form>
    </section>`;
}

function abaAparencia() {
  return `
    <section class="bloco">
      <h3>Aparência do app</h3>
      <div class="temas" role="group" aria-label="Tema">
        ${TEMAS.map(([id, r]) => `<button class="tema-opcao" data-tema-de="${id}" aria-pressed="${id === temaSalvo()}">
          <span class="previa previa-${id}"><i></i><i></i></span>
          <strong>${r}</strong>${id === 'sistema' ? '<small>igual ao do computador</small>' : ''}
        </button>`).join('')}
      </div>
    </section>`;
}

const MIOLOS = { perfil: abaPerfil, estudo: abaEstudo, seguranca: abaSeguranca, aparencia: abaAparencia };

export function abrirConfiguracoes(aoSair) {
  const d = dialogo('Configurações', '');
  d.classList.add('config');
  d.setAttribute('aria-label', 'Configurações');
  d.innerHTML = `
    <nav>
      <h2>Configurações</h2>
      ${ABAS.map(([id, nome, ic]) => `<button data-aba="${id}">${icone(ic, 18)}<span>${nome}</span></button>`).join('')}
      <button class="config-sair" data-sair>${icone('sair', 18)}<span>Sair da conta</span></button>
    </nav>
    <div class="config-corpo">
      <header>
        <div><h3 data-titulo></h3><p class="apoio" data-subtitulo></p></div>
        <button class="config-fechar" data-fechar aria-label="Fechar">${icone('fechar')}</button>
      </header>
      <p class="config-aviso" role="status" data-aviso hidden></p>
      <div class="config-miolo" data-miolo></div>
    </div>`;
  const $ = (q) => d.querySelector(q);
  let aba = 'perfil';

  // O aviso fica dentro da janela: um <dialog> modal cobre os avisos da página.
  function dizer(texto, erro = false) {
    const el = $('[data-aviso]');
    el.textContent = texto;
    el.classList.toggle('erro', erro);
    el.hidden = !texto;
  }
  function desenhar() {
    const [, nome, , sub] = ABAS.find((a) => a[0] === aba);
    $('[data-titulo]').textContent = nome;
    $('[data-subtitulo]').textContent = sub;
    d.querySelectorAll('[data-aba]').forEach((b) => b.toggleAttribute('aria-current', b.dataset.aba === aba));
    const miolo = $('[data-miolo]'), rolagem = miolo.scrollTop;
    miolo.innerHTML = MIOLOS[aba]();
    miolo.scrollTop = rolagem;
  }
  async function fazer(f, msg) {
    dizer('');
    try {
      await f();
      await app.recarregarEu();
      await app.recarregarSessao();
      desenhar();
      app.render();
      if (msg) dizer(msg);
    } catch (e) {
      dizer(e.message, true);
    }
  }

  d.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target, f = new FormData(form);
    const n = (k) => Math.round(Number(f.get(k)));
    switch (form.dataset.form) {
      case 'apelido':
        return fazer(() => api.pedir('PATCH', '/eu', { usuario: f.get('usuario'), nome: f.get('usuario') }), 'Apelido salvo.');
      case 'bio':
        return fazer(() => api.pedir('PATCH', '/eu', { bio: f.get('bio') }), 'Bio salva.');
      case 'motivo':
        return fazer(() => api.pedir('POST', '/eu/motivos', { nome: f.get('nome'), minutos: n('minutos') }), 'Motivo criado.');
      case 'email':
        return fazer(() => api.pedir('POST', '/eu/email', { atual: f.get('atual'), email: f.get('email'), codigo: f.get('codigo') }), 'E-mail trocado. As outras sessões foram encerradas.');
      case 'senha':
        return fazer(() => api.pedir('POST', '/eu/senha', { atual: f.get('atual'), nova: f.get('nova') }), 'Senha trocada.');
      case 'estudo': {
        const c = structuredClone(app.eu.config);
        c.pomodoro = {
          ativo: f.has('ativo'), voltar_ao_foco_sozinho: f.has('voltar'),
          foco_min: n('foco_min'), pausa_curta_min: n('pausa_curta_min'),
          pausa_longa_min: n('pausa_longa_min'), ciclos_ate_longa: n('ciclos_ate_longa'),
        };
        c.limite_do_intervalo_min = n('limite');
        return fazer(() => api.pedir('PUT', '/eu/config', c), 'Configurações salvas.');
      }
    }
  });
  d.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-publico]')) {
      fazer(() => api.pedir('PUT', '/eu/publico', { publico: t.checked }));
    } else if (t.matches('[data-foto]') && t.files[0]) {
      const arquivo = t.files[0];
      fazer(async () => {
        const foto = await reduzir(arquivo).catch(() => { throw new Error('Não consegui ler essa imagem. Tente outra.'); });
        await api.pedir('PUT', '/eu/foto', { foto });
      }, 'Foto atualizada.');
    }
  });
  d.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.aba) {
      aba = b.dataset.aba;
      dizer('');
      desenhar();
    } else if (b.matches('[data-sair]')) {
      d.close();
      aoSair();
    } else if (b.matches('[data-codigo-email]')) {
      const email = b.form.email.value.trim();
      if (!b.form.email.checkValidity() || !email) { dizer('Digite o novo e-mail primeiro.', true); return; }
      api.pedir('POST', '/auth/codigo', { email })
        .then(() => dizer('Se o endereço puder ser usado, enviamos um código. Olhe também o spam.'))
        .catch((err) => dizer(err.message, true));
    } else if (b.matches('[data-tirar-foto]')) {
      fazer(() => api.pedir('PUT', '/eu/foto', { foto: null }), 'Foto removida.');
    } else if (b.dataset.campo) {
      const avatar = { pele: 0, cabelo: 0, cor_do_cabelo: 0, roupa: 0, ...app.eu.avatar, [b.dataset.campo]: Number(b.dataset.valor) };
      fazer(() => api.pedir('PATCH', '/eu', { avatar }));
    } else if (b.dataset.temaDe) {
      aplicarTema(b.dataset.temaDe);
      desenhar();
    } else if (b.dataset.predefinicao) {
      const [, foco, curta, longa, ciclos] = PREDEFINICOES[b.dataset.predefinicao];
      const form = b.form;
      form.foco_min.value = foco; form.pausa_curta_min.value = curta;
      form.pausa_longa_min.value = longa; form.ciclos_ate_longa.value = ciclos;
    } else if (b.dataset.tirarMotivo) {
      fazer(() => api.pedir('DELETE', '/eu/motivos/' + encodeURIComponent(b.dataset.tirarMotivo)), 'Motivo removido.');
    }
  });
  desenhar();
  return d;
}
