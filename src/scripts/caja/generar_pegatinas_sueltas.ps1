# Monta src\Caja_Pegatinas_Sueltas.psd (pegatinas de 16, 6 y 4 cm para una caja sin imprimir) con Photoshop
# y las exporta a src\Export\Caja\Pegatinas_sueltas.
# Antes hay que generar los gráficos: generar_graficos.ps1
# Uso: powershell -File generar_pegatinas_sueltas.ps1
$ErrorActionPreference = 'Stop'
$src = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$psd = Join-Path $src 'Caja_Pegatinas_Sueltas.psd'
if (Test-Path $psd) {
  # Copia de seguridad antes de sustituirlo (puede tener retoques a mano)
  $bk = Join-Path $src '_backup'; New-Item -ItemType Directory -Force $bk | Out-Null
  Copy-Item $psd (Join-Path $bk ("Caja_Pegatinas_Sueltas_" + (Get-Date -Format 'yyyyMMdd_HHmm') + '.psd'))
  Remove-Item $psd -Force -Confirm:$false
}
$js = "var ROOT = '" + ($src -replace '\\', '/') + "';`n" + [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'comun.jsx')) + "`n" + [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'pegatinas_caja.jsx'))
try { $ps = New-Object -ComObject Photoshop.Application }
catch { throw "No puedo conectar con Photoshop ($($_.Exception.Message)). Ábrelo primero y vuelve a probar." }
$r = $ps.DoJavaScript($js)
Write-Host "Resultado: $r"
