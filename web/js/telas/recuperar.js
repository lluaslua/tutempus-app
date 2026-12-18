// Esqueci minha senha, em três telas: e-mail, código de 6 dígitos e senha nova.
import * as api from '../api.js';
import { icone } from '../ui.js';
import { telaCodigo } from './codigo.js';

// Envia o formulário com o círculo girando no botão e mostra o erro, se houver.
function enviar(form, rotulo, trabalho) {
  form.onsubmit = async (e) => {
    e.preventDefault();
    const botao = form.querySelector('.grande-botao');
    const erro = form.querySelector('.erro-de-form');
    const antes = botao.innerHTML;
    botao.disabled = true;
    botao.setAttribute('aria-busy', 'true');
    botao.innerHTML = `<span class="girando" aria-hidden="true"></span><span>${rotulo}</span>`;
    erro.hidden = true;
    try {
      await trabalho(Object.fromEntries(new FormData(form)));
    } catch (err) {
      erro.textContent = err.message;
      erro.hidden = false;
      botao.disabled = false;
      botao.removeAttribute('aria-busy');
      botao.innerHTML = antes;
    }
  };
}

export function telaRecuperar(raiz, { aoVoltar, aoConcluir, email = '' }) {
  raiz.innerHTML = `
    <div class="entrada">
      <form class="entrada-cartao">
        <header>
          <h1>Recuperar senha</h1>
          <p>Informe o e-mail da sua conta</p>
        </header>
        <label class="campo"><b>E-mail</b>
          <input name="email" type="email" required autocomplete="email" autocapitalize="none" spellcheck="false"></label>
        <p class="erro-de-form" role="alert" hidden></p>
        <button class="primario grande-botao">Continuar</button>
        <p class="troca"><button type="button" class="link" data-voltar>Voltar</button></p>
      </form>
    </div>`;
  const form = raiz.querySelector('form');
  form.email.value = email;
  form.email.focus();
  form.querySelector('[data-voltar]').onclick = aoVoltar;
  enviar(form, 'Enviando…', async ({ email }) => {
    email = email.trim().toLowerCase();
    await api.recuperarSenha(email);
    const voltarAoEmail = () => telaRecuperar(raiz, { aoVoltar, aoConcluir, email });
    telaCodigo(raiz, {
      email,
      previa: false,
      aoReenviar: () => api.recuperarSenha(email),
      aoVoltar: voltarAoEmail,
      aoConfirmar: async (codigo) => {
        await api.conferirRecuperacao(email, codigo);
        telaNovaSenha(raiz, { email, codigo, aoConcluir, aoVoltar: voltarAoEmail });
      },
    });
  });
}

function telaNovaSenha(raiz, { email, codigo, aoConcluir, aoVoltar }) {
  raiz.innerHTML = `
    <div class="entrada">
      <form class="entrada-cartao">
        <header>
          <h1>Nova senha</h1>
          <p>Escolha a senha nova da sua conta</p>
        </header>
        <div class="campo"><label for="senha"><b>Senha</b></label>
          <div class="senha">
            <input id="senha" name="senha" type="password" required minlength="10" maxlength="128" autocomplete="new-password">
            <button type="button" class="olho" aria-label="Mostrar senha" title="Mostrar senha">${icone('olhoFechado')}</button>
          </div>
          <small>De 10 a 128 caracteres.</small>
        </div>
        <p class="erro-de-form" role="alert" hidden></p>
        <button class="primario grande-botao">Salvar nova senha</button>
        <p class="troca"><button type="button" class="link" data-voltar>Voltar</button></p>
      </form>
    </div>`;
  const form = raiz.querySelector('form');
  const senha = form.querySelector('#senha');
  senha.focus();
  form.querySelector('[data-voltar]').onclick = aoVoltar;
  form.querySelector('.olho').onclick = (e) => {
    const b = e.currentTarget, mostrar = senha.type === 'password';
    senha.type = mostrar ? 'text' : 'password';
    b.innerHTML = icone(mostrar ? 'olho' : 'olhoFechado');
    b.title = mostrar ? 'Ocultar senha' : 'Mostrar senha';
    b.setAttribute('aria-label', b.title);
  };
  enviar(form, 'Salvando…', async ({ senha }) => {
    await api.redefinirSenha(email, codigo, senha);
    aoConcluir();
  });
}
