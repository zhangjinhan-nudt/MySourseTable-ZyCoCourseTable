param([switch]$Restart)
$ErrorActionPreference = 'Stop'
$serviceDir = $PSScriptRoot
$listener = Get-NetTCPConnection -LocalPort 8787 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listener) {
  try { $health = Invoke-RestMethod 'http://127.0.0.1:8787/api/health' -TimeoutSec 3 } catch { throw 'Port 8787 is occupied by another service.' }
  if (-not $health.ok) { throw 'Port 8787 is occupied by another service.' }
  if (-not $Restart) { Write-Output 'Course services already running on 127.0.0.1:8787'; exit }
  $running = Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)"
  if ($running.Name -ne 'node.exe' -or $running.CommandLine -notlike '*--env-file=.env.local index.mjs*') { throw 'Cannot verify existing course service process.' }
  Stop-Process -Id $listener.OwningProcess
}
$nodePath = (Get-Command node).Source
$process = Start-Process -FilePath $nodePath -ArgumentList '--env-file=.env.local','index.mjs' -WorkingDirectory $serviceDir -WindowStyle Hidden -RedirectStandardOutput (Join-Path $serviceDir 'service.log') -RedirectStandardError (Join-Path $serviceDir 'service-error.log') -PassThru
$process.Id | Set-Content -LiteralPath (Join-Path $serviceDir 'service.pid')
Write-Output "Course services started (PID $($process.Id)) on 127.0.0.1:8787"
