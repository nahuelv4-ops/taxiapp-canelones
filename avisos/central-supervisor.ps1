$ErrorActionPreference = 'Stop'

$nodeExe = 'C:\Program Files\nodejs\node.exe'
$centralScript = Join-Path $PSScriptRoot 'central.js'
$logDirectory = Join-Path $PSScriptRoot 'logs'
$logFile = Join-Path $logDirectory 'central.log'

New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null

$mutex = [System.Threading.Mutex]::new($false, 'Local\TaxiAppCanelonesCentral')
$hasMutex = $false

try {
    try {
        $hasMutex = $mutex.WaitOne(0, $false)
    }
    catch [System.Threading.AbandonedMutexException] {
        $hasMutex = $true
    }

    if (-not $hasMutex) {
        Add-Content -LiteralPath $logFile -Value "$(Get-Date -Format o) Inicio omitido: la central ya esta supervisada."
        exit 0
    }

    if (-not (Test-Path -LiteralPath $nodeExe)) {
        throw "No se encontro Node.js en $nodeExe"
    }
    if (-not (Test-Path -LiteralPath $centralScript)) {
        throw "No se encontro la central en $centralScript"
    }

    Set-Location -LiteralPath $PSScriptRoot
    $env:GOOGLE_CLOUD_PROJECT = 'taxiapp-canelones'

    while ($true) {
        Add-Content -LiteralPath $logFile -Value "$(Get-Date -Format o) Iniciando central de avisos."
        & $nodeExe $centralScript *>> $logFile
        $exitCode = $LASTEXITCODE
        Add-Content -LiteralPath $logFile -Value "$(Get-Date -Format o) La central termino con codigo $exitCode; reintento en 5 segundos."
        Start-Sleep -Seconds 5
    }
}
catch {
    Add-Content -LiteralPath $logFile -Value "$(Get-Date -Format o) Error del supervisor: $($_.Exception.Message)"
    throw
}
finally {
    if ($hasMutex) {
        $mutex.ReleaseMutex()
    }
    $mutex.Dispose()
}
