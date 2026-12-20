# Publica uma versão nova do Tu Tempus para o app se atualizar sozinho.
#   .\publicar-versao.ps1 -Versao 0.2.0 -Notas "O que mudou"
#
# O que faz: põe a versão nos arquivos, compila o instalador ASSINADO com a sua chave privada, monta
# o latest.json e cria a release no repositório PÚBLICO do app (instalador, assinatura e
# latest.json; o código-fonte continua privado).
#
# Antes de usar (uma vez só):
#   1. A chave privada fica em $HOME\.tauri\tutempus.key (nunca no Git). A chave pública já está no
#      src-tauri\tauri.conf.json.
#   2. O repositório público lluaslua/tutempus-app existe (as releases ficam nele).
param(
    [Parameter(Mandatory)][string]$Versao,
    [string]$Notas = 'Melhorias e correções.'
)
$ErrorActionPreference = 'Stop'
$repo = 'lluaslua/tutempus-app'
$chave = Join-Path $HOME '.tauri\tutempus.key'
if ($Versao -notmatch '^\d+\.\d+\.\d+$') { throw 'Use a versão no formato 1.2.3' }
if (-not (Test-Path $chave)) { throw "Não achei a chave privada em $chave." }
if ((Get-Content "$PSScriptRoot\src-tauri\tauri.conf.json" -Raw) -match 'COLE_AQUI') { throw 'A chave pública ainda não está no tauri.conf.json.' }

# Só vale subir versão MAIOR que a atual: o app recusa voltar para uma antiga.
$atual = [version]((Get-Content "$PSScriptRoot\src-tauri\tauri.conf.json" -Raw | ConvertFrom-Json).version)
if ([version]$Versao -le $atual) { throw "A versão $Versao precisa ser maior que a atual ($atual)." }

$senhaSegura = Read-Host 'Senha da chave de assinatura' -AsSecureString
$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content $chave -Raw
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($senhaSegura))
try {
    # Versão nos dois arquivos (a primeira ocorrência de cada).
    $conf = "$PSScriptRoot\src-tauri\tauri.conf.json"
    # Lê e grava em UTF-8 sem BOM: sem isso o PowerShell 5.1 lê como ANSI e estraga os acentos a cada versão.
    $utf8 = [Text.UTF8Encoding]::new($false)
    $texto = [IO.File]::ReadAllText($conf, $utf8)
    [IO.File]::WriteAllText($conf, ([regex]'"version": "[^"]*"').Replace($texto, "`"version`": `"$Versao`"", 1), $utf8)
    $cargo = "$PSScriptRoot\src-tauri\Cargo.toml"
    $texto = [IO.File]::ReadAllText($cargo, $utf8)
    [IO.File]::WriteAllText($cargo, ([regex]'(?m)^version = "[^"]*"').Replace($texto, "version = `"$Versao`"", 1), $utf8)

    Push-Location "$PSScriptRoot\src-tauri"
    cargo tauri build
    if ($LASTEXITCODE -ne 0) { throw 'A compilação falhou.' }
    Pop-Location

    $pasta = "$PSScriptRoot\src-tauri\target\release\bundle\nsis"
    $instalador = Get-ChildItem $pasta -Filter "*_${Versao}_x64-setup.exe" | Select-Object -First 1
    $assinatura = "$($instalador.FullName).sig"
    if (-not $instalador -or -not (Test-Path $assinatura)) { throw 'Não achei o instalador assinado.' }

    $saida = Join-Path $env:TEMP "tutempus-release-$Versao"
    New-Item -ItemType Directory -Force $saida | Out-Null
    $nome = "Tu-Tempus_${Versao}_x64-setup.exe"
    Copy-Item $instalador.FullName (Join-Path $saida $nome) -Force
    $json = [ordered]@{
        version  = $Versao
        notes    = $Notas
        pub_date = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
        platforms = @{ 'windows-x86_64' = [ordered]@{
            signature = (Get-Content $assinatura -Raw).Trim()
            url       = "https://github.com/$repo/releases/download/v$Versao/$nome"
        } }
    } | ConvertTo-Json -Depth 5
    [IO.File]::WriteAllText((Join-Path $saida 'latest.json'), $json)

    Write-Host "`nPronto para publicar a versão $Versao em ${repo}:"
    Get-ChildItem $saida | ForEach-Object { Write-Host "  $($_.Name)" }
    if ((Read-Host 'Publicar agora? (s/n)') -ne 's') { Write-Host "Não publicado. Os arquivos estão em $saida"; return }
    gh release create "v$Versao" (Join-Path $saida $nome) (Join-Path $saida 'latest.json') --repo $repo --title "Tu Tempus $Versao" --notes $Notas
    if ($LASTEXITCODE -ne 0) { throw "O gh não conseguiu criar a release (código $LASTEXITCODE). Nada foi publicado." }
    Write-Host "Publicado. Quem tem o app recebe o aviso em até 6 horas (ou ao reabrir)."
}
finally {
    Remove-Item Env:\TAURI_SIGNING_PRIVATE_KEY, Env:\TAURI_SIGNING_PRIVATE_KEY_PASSWORD -ErrorAction SilentlyContinue
}
