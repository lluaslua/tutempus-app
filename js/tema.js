export const TEMAS = [['sistema', 'Sistema'], ['claro', 'Claro'], ['escuro', 'Escuro']];

export const temaSalvo = () => localStorage.getItem('tutempus.tema') || 'sistema';

export function aplicarTema(t) {
  localStorage.setItem('tutempus.tema', t);
  if (t === 'sistema') delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = t;
}
