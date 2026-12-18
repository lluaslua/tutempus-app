// Endereço da API, sem barra no fim. Vazio = o mesmo endereço que serve esta página
// (é o caso no site e rodando a API no PC). No app desktop o Rust define este valor
// antes de a página carregar, por isso aqui só entra o padrão.
window.TUTEMPUS_API ??= '';
