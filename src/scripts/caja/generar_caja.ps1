# Monta src\Caja_Modern_Coliseum.psd con Photoshop y exporta las caras a src\Export\Caja.
# Antes hay que generar los gráficos: generar_graficos.ps1
# Uso: powershell -File generar_caja.ps1
$ErrorActionPreference = 'Stop'
$src = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$psd = Join-Path $src 'Caja_Modern_Coliseum.psd'
if (Test-Path $psd) {
  # Copia de seguridad antes de sustituirlo (puede tener retoques a mano)
  $bk = Join-Path $src '_backup'; New-Item -ItemType Directory -Force $bk | Out-Null
  Copy-Item $psd (Join-Path $bk ("Caja_Modern_Coliseum_" + (Get-Date -Format 'yyyyMMdd_HHmm') + '.psd'))
  Remove-Item $psd -Force -Confirm:$false
}
$js = "var ROOT = '" + ($src -replace '\\', '/') + "';`n" + [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'comun.jsx')) + "`n" + [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'caja.jsx'))
try { $ps = New-Object -ComObject Photoshop.Application }
catch { throw "No puedo conectar con Photoshop ($($_.Exception.Message)). Ábrelo primero y vuelve a probar." }
$r = $ps.DoJavaScript($js)
Write-Host "Resultado: $r"
