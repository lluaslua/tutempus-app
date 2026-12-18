# Tu Tempus (app)

O app do Tu Tempus: as telas (HTML, CSS e JS, sem build) e o programa de desktop em Tauri (Rust).

```
web/        as telas. É o que o site e o app mostram
src-tauri/  o app desktop: janela única, ícone na bandeja, fechar esconde
```

## App desktop

Precisa do Rust e do WebView2 (já vem com o Edge). Dentro de `src-tauri/`:

```powershell
cargo build --release
```

O executável fica em `src-tauri\target\release\tutempus.exe` (uns 6 MB). Ele já abre falando com
`https://tutempus.onrender.com`.

- **Uma janela só.** Abrir de novo traz a janela que já existe.
- **Bandeja.** Fechar (X) só esconde; clique no ícone para abrir. No menu do ícone: *Iniciar com o
  Windows* (abre já escondido) e *Sair*.
- **Segurança.** A janela só carrega as telas embutidas, e as chamadas de rede saem pelo Rust, que só
  aceita o servidor do Tu Tempus (`src-tauri/capabilities/default.json`). Qualquer outro endereço é
  recusado, sem ferramentas de desenvolvedor e sem acesso a arquivos ou comandos do PC.
- **Testar com a API rodando no PC:** `$env:TUTEMPUS_API = 'http://127.0.0.1:8090'` antes de abrir o exe.

## Site

O site é a mesma pasta `web/`, servida pela API (repositório `tutempus-api`, que guarda uma cópia em
`app/`: depois de mexer em `web/`, rode `.\sincronizar-app.ps1` lá antes do push).
