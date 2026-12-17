# Monta src\Caja_Base_Pegatinas.psd (texto de detrás: 16 × 16 cm en 4 pegatinas de 8 × 8) con Photoshop
# y exporta las pegatinas a src\Export\Caja\Pegatinas_base.
# Antes hay que generar los gráficos: generar_graficos.ps1
# Uso: powershell -File generar_pegatinas.ps1
$ErrorActionPreference = 'Stop'
$src = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$psd = Join-Path $src 'Caja_Base_Pegatinas.psd'
if (Test-Path $psd) {
  # Copia de seguridad antes de sustituirlo (puede tener retoques a mano)
  $bk = Join-Path $src '_backup'; New-Item -ItemType Directory -Force $bk | Out-Null
  Copy-Item $psd (Join-Path $bk ("Caja_Base_Pegatinas_" + (Get-Date -Format 'yyyyMMdd_HHmm') + '.psd'))
  Remove-Item $psd -Force -Confirm:$false
}
$js = "var ROOT = '" + ($src -replace '\\', '/') + "';`n" + [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'comun.jsx')) + "`n" + [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'pegatinas_base.jsx'))
try { $ps = New-Object -ComObject Photoshop.Application }
catch { throw "No puedo conectar con Photoshop ($($_.Exception.Message)). Ábrelo primero y vuelve a probar." }
$r = $ps.DoJavaScript($js)
Write-Host "Resultado: $r"
