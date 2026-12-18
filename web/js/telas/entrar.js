import * as api from '../api.js';
import { avisar, esc, icone, esqueletoApp } from '../ui.js';
import { telaRecuperar } from './recuperar.js';
import { telaCodigo } from './codigo.js';

const NIVEIS = ['', 'Fraca', 'Razoável', 'Boa', 'Forte'];

function forca(senha) {
  const regras = [
    [senha.length >= 10, '10 caracteres ou mais'],
    [/\p{Ll}/u.test(senha) && /\p{Lu}/u.test(senha), 'Maiúscula e minúscula'],
    [/\d/.test(senha), 'Número'],
    [/[^\p{L}\d]/u.test(senha), 'Símbolo'],
  ];
  let nivel = 0;
  if (senha) nivel = senha.length < 10 ? 1 : Math.max(1, regras.filter(([ok]) => ok).length);
  return { regras, nivel };
}

function medidor(senha) {
  const { regras, nivel } = forca(senha);
  return `
    <div class="forca-titulo"><span>Força da senha</span><strong aria-live="polite">${NIVEIS[nivel]}</strong></div>
    <div class="forca-barras" data-nivel="${nivel}" aria-hidden="true">${[1, 2, 3, 4].map((i) => `<i class="${i <= nivel ? 'on' : ''}"></i>`).join('')}</div>
    <ul>${regras.map(([ok, t]) => `<li class="${ok ? 'ok' : ''}"><span aria-hidden="true">${ok ? '✓' : '○'}</span>${t}</li>`).join('')}</ul>`;
}

export function telaEntrar(raiz, aoEntrar) {
  let cadastro = false;
  let rascunho = {}; // apelido e e-mail digitados, para não perder ao voltar da tela do código
  const desenhar = () => {
    raiz.innerHTML = `
      <div class="entrada">
        <span class="marca"><img src="assets/marca.svg" alt="" width="40" height="40"><span>Tu Tempus</span></span>
        <form class="entrada-cartao">
          <header>
            <h1>${cadastro ? 'Criar conta' : 'Bem-vindo de volta'}</h1>
            <p>${cadastro ? 'Primeiro, os dados da sua conta.' : 'Faça login para continuar'}</p>
          </header>
          ${cadastro ? `
            <label class="campo"><b>Apelido</b>
              <input name="usuario" value="${esc(rascunho.usuario)}" required pattern="[a-z0-9_]{3,20}" autocomplete="username" autocapitalize="none" spellcheck="false">
              <small>De 3 a 20 caracteres: letras minúsculas, números ou _</small></label>
            <label class="campo"><b>E-mail</b>
              <input name="email" type="email" value="${esc(rascunho.email)}" required autocomplete="email"></label>`
    : `
            <label class="campo"><b>E-mail</b>
              <input name="login" required autocomplete="username" autocapitalize="none" spellcheck="false"></label>`}
          <div class="campo"><label for="senha"><b>Senha</b></label>
            <div class="senha">
              <input id="senha" name="senha" type="password" required ${cadastro ? 'minlength="10" maxlength="128" autocomplete="new-password"' : 'autocomplete="current-password"'}>
              <button type="button" class="olho" aria-label="Mostrar senha" title="Mostrar senha">${icone('olhoFechado')}</button>
            </div>
          </div>
          ${cadastro ? `<div class="forca" data-forca>${medidor('')}</div>` : `
            <div class="entrada-opcoes">
              <label><input type="checkbox" name="lembrar" checked> Lembrar de mim</label>
              <button type="button" class="link" data-esqueci>Esqueci minha senha</button>
            </div>`}
          <p class="erro-de-form" role="alert" hidden></p>
          <button class="primario grande-botao">${cadastro ? 'Criar conta' : `Entrar ${icone('seta', 18)}`}</button>
          <p class="troca">${cadastro ? 'Já tem conta?' : 'Sem conta?'}
            <button type="button" class="link" data-troca>${cadastro ? 'Entre aqui' : 'Cadastre aqui'}</button></p>
        </form>
      </div>`;
    const form = raiz.querySelector('form');
    const senha = form.querySelector('#senha');
    form.querySelector('[data-troca]').onclick = () => { cadastro = !cadastro; desenhar(); };
    form.querySelector('[data-esqueci]')?.addEventListener('click', () =>
      telaRecuperar(raiz, {
        aoVoltar: desenhar,
        aoConcluir: () => { desenhar(); avisar('Senha alterada. Entre com a nova senha.'); },
      }));
    form.querySelector('.olho').onclick = (e) => {
      const b = e.currentTarget, mostrar = senha.type === 'password';
      senha.type = mostrar ? 'text' : 'password';
      b.innerHTML = icone(mostrar ? 'olho' : 'olhoFechado');
      b.title = mostrar ? 'Ocultar senha' : 'Mostrar senha';
      b.setAttribute('aria-label', b.title);
    };
    if (cadastro) senha.addEventListener('input', () => {
      form.querySelector('[data-forca]').innerHTML = medidor(senha.value);
    });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      const botao = form.querySelector('.grande-botao');
      const erro = form.querySelector('.erro-de-form');
      const rotuloDoBotao = botao.innerHTML;
      // Círculo girando no botão enquanto o servidor responde (no plano grátis ele pode demorar a acordar).
      botao.disabled = true;
      botao.setAttribute('aria-busy', 'true');
      botao.innerHTML = `<span class="girando" aria-hidden="true"></span><span>${cadastro ? 'Criando conta…' : 'Entrando…'}</span>`;
      erro.hidden = true;
      try {
        if (cadastro) {
          // Passo 2 do cadastro: confirmar o e-mail com um código antes de criar a conta.
          rascunho = { usuario: d.usuario, email: d.email };
          await api.enviarCodigo(d.email);
          telaCodigo(raiz, {
            email: d.email,
            previa: !api.VERIFICACAO_REAL,
            aoReenviar: () => api.enviarCodigo(d.email),
            aoVoltar: desenhar,
            aoConfirmar: async (codigo) => {
              await api.registrar({ ...d, nome: d.usuario, codigo });
              raiz.innerHTML = esqueletoApp();
              await aoEntrar();
            },
          });
          return;
        }
        await api.entrar(d.login, d.senha, 'lembrar' in d);
        raiz.innerHTML = esqueletoApp();
        await aoEntrar();
      } catch (err) {
        erro.textContent = err.message;
        erro.hidden = false;
        botao.disabled = false;
        botao.removeAttribute('aria-busy');
        botao.innerHTML = rotuloDoBotao;
      }
    };
  };
  desenhar();
}
