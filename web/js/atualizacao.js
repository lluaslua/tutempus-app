// Aviso de versão nova no app desktop. A interface só pergunta ao Rust "tem atualização?" e pede
// "instalar": quem baixa, confere a assinatura e instala é o Rust, de um endereço fixo no
// tauri.conf.json. No navegador (sem o app) este módulo não faz nada.
import { esc } from './ui.js';

const invocar = window.__TAURI__?.core?.invoke;
const CADA_6_HORAS = 6 * 60 * 60 * 1000;
let versaoDispensada = '';
let aviso = null;

function fechar() {
  aviso?.remove();
  aviso = null;
}

function mostrar(info) {
  if (info.versao === versaoDispensada) return;
  fechar();
  aviso = document.createElement('div');
  aviso.className = 'aviso-update';
  aviso.setAttribute('role', 'status');
  aviso.innerHTML = `
    <div class="aviso-update-texto">
      <strong>Nova versão disponível: ${esc(info.versao)}</strong>
      <span class="apoio" data-estado>O Tu Tempus reinicia sozinho ao terminar.</span>
    </div>
    <div class="aviso-update-acoes">
      <button class="primario" data-instalar>Atualizar agora</button>
      <button class="discreto" data-depois>Depois</button>
    </div>`;
  document.body.append(aviso);
  const botao = aviso.querySelector('[data-instalar]');
  const estado = aviso.querySelector('[data-estado]');
  aviso.querySelector('[data-depois]').onclick = () => { versaoDispensada = info.versao; fechar(); };
  botao.onclick = async () => {
    botao.disabled = true;
    botao.innerHTML = '<span class="girando" aria-hidden="true"></span><span>Baixando…</span>';
    estado.textContent = 'Baixando e conferindo a assinatura…';
    try {
      await invocar('instalar_atualizacao'); // no Windows, o instalador fecha o app e abre o novo
    } catch (err) {
      botao.disabled = false;
      botao.textContent = 'Tentar de novo';
      estado.textContent = 'Não consegui atualizar: ' + String(err).slice(0, 120);
    }
  };
}

async function procurar() {
  try {
    const info = await invocar('verificar_atualizacao');
    if (info) mostrar(info);
  } catch { /* sem internet, ou ainda sem versão publicada: tenta de novo mais tarde */ }
}

export function iniciarAtualizacoes() {
  if (!invocar) return;
  setTimeout(procurar, 15_000); // sem atrapalhar a abertura
  setInterval(procurar, CADA_6_HORAS);
}
