// Tela "Digite o código": 6 caixinhas, uma por dígito. Serve para o cadastro e,
// depois, para a recuperação de senha.
const TAM = 6;

export function telaCodigo(raiz, { email, previa = true, aoConfirmar, aoVoltar, aoReenviar }) {
  raiz.innerHTML = `
    <div class="entrada">
      <form class="entrada-cartao" novalidate>
        <header>
          <h1>Digite o código</h1>
          <p>Código de ${TAM} dígitos para <span data-email></span></p>
        </header>
        <div class="campo"><b id="rotulo-codigo">Código</b>
          <div class="codigo" role="group" aria-labelledby="rotulo-codigo">
            ${Array.from({ length: TAM }, (_, i) =>
              `<input inputmode="numeric" maxlength="1" autocomplete="${i ? 'off' : 'one-time-code'}" aria-label="Dígito ${i + 1}">`).join('')}
          </div>
        </div>
        ${previa
          ? '<p class="codigo-aviso">Esta tela é uma prévia: nenhum e-mail foi enviado ainda.</p>'
          : '<p class="codigo-aviso">Não chegou? Olhe o spam. Se você já tem conta, volte e use "Esqueci minha senha".</p>'}
        <p class="erro-de-form" role="alert" hidden></p>
        <button class="primario grande-botao">Confirmar código</button>
        <p class="troca">
          ${aoReenviar ? '<button type="button" class="link" data-reenviar>Reenviar código</button> · ' : ''}<button type="button" class="link" data-voltar>Voltar</button></p>
      </form>
    </div>`;
  const form = raiz.querySelector('form');
  const caixas = [...form.querySelectorAll('.codigo input')];
  const erro = form.querySelector('.erro-de-form');
  form.querySelector('[data-email]').textContent = email;
  const valor = () => caixas.map((c) => c.value).join('');
  const preencher = (de, texto) => {
    const digitos = texto.replace(/\D/g, '').slice(0, TAM - de);
    [...digitos].forEach((d, k) => { caixas[de + k].value = d; });
    caixas[Math.min(de + digitos.length, TAM - 1)].focus();
  };

  caixas.forEach((c, i) => {
    c.addEventListener('input', () => {
      if (c.value.length > 1) { preencher(i, c.value); return; }
      c.value = c.value.replace(/\D/g, '');
      if (c.value && i < TAM - 1) caixas[i + 1].focus();
    });
    c.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !c.value && i > 0) caixas[i - 1].focus();
      if (e.key === 'ArrowLeft' && i > 0) caixas[i - 1].focus();
      if (e.key === 'ArrowRight' && i < TAM - 1) caixas[i + 1].focus();
    });
    c.addEventListener('paste', (e) => {
      e.preventDefault();
      preencher(i, e.clipboardData.getData('text'));
    });
    c.addEventListener('focus', () => c.select());
  });
  caixas[0].focus();

  form.querySelector('[data-voltar]').onclick = aoVoltar;
  const reenviar = form.querySelector('[data-reenviar]');
  if (reenviar) reenviar.onclick = async () => {
    reenviar.disabled = true;
    try { await aoReenviar(); erro.hidden = true; } catch (err) { erro.textContent = err.message; erro.hidden = false; }
    reenviar.disabled = false;
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    const botao = form.querySelector('.grande-botao');
    const rotulo = botao.innerHTML;
    if (valor().length < TAM) {
      erro.textContent = `Digite os ${TAM} dígitos do código.`;
      erro.hidden = false;
      caixas[valor().length].focus();
      return;
    }
    botao.disabled = true;
    botao.setAttribute('aria-busy', 'true');
    botao.innerHTML = '<span class="girando" aria-hidden="true"></span><span>Confirmando…</span>';
    erro.hidden = true;
    try {
      await aoConfirmar(valor());
    } catch (err) {
      erro.textContent = err.message;
      erro.hidden = false;
      botao.disabled = false;
      botao.removeAttribute('aria-busy');
      botao.innerHTML = rotulo;
    }
  };
}
