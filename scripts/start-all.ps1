<#
.SYNOPSIS
  Starts the quiz platform's infrastructure and Spring services from the repository-root .env.

.DESCRIPTION
  1. Loads .env (KEY=VALUE lines; empty values are skipped) into this process's environment.
  2. Starts Consul, Kafka and Redis: `docker start` for containers that already exist,
     otherwise `docker compose -f docker/infra-compose.yaml up -d`.
  3. Builds any service whose jar is missing (or every service with -Build).
  4. Starts each jar in the background with -Djdk.net.unixdomain.tmpdir, logging to
     logs/<service>.log (stdout) and logs/<service>.err.log (stderr).
  Services already running are left alone. PostgreSQL (port 6543) must already be running.

.EXAMPLE
  .\scripts\start-all.ps1            # start everything
  .\scripts\start-all.ps1 -Build     # rebuild every jar first
  .\scripts\start-all.ps1 -Stop      # stop the Spring services (infra keeps running)
  .\scripts\start-all.ps1 -Stop -Only user-data; .\scripts\start-all.ps1 -Build -Only user-data
#>
param(
    [switch]$Build,
    [switch]$Stop,
    [switch]$NoInfra,
    # Limit -Stop / -Build / start to these services, e.g. -Only user-data,quiz-service
    [string[]]$Only
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Services = @('api-gateway', 'auth-service', 'question-service', 'quiz-service',
              'api-content-service', 'notification-service', 'user-data')
if ($Only) {
    $unknown = @($Only | Where-Object { $Services -notcontains $_ })
    if ($unknown.Count -gt 0) { throw "Unknown service(s): $($unknown -join ', ')" }
    $Services = @($Services | Where-Object { $Only -contains $_ })
}
$Required = @('POSTGRES_USERNAME', 'POSTGRES_PASSWORD', 'JWT_SECRET_KEY', 'JWT_EXPIRATION',
              'MAIL_USERNAME', 'MAIL_PASSWORD')

function Get-ServiceProcess([string]$Name) {
    Get-CimInstance Win32_Process -Filter "Name = 'java.exe'" |
        Where-Object { $_.CommandLine -like "*$Name-0.0.1-SNAPSHOT.jar*" }
}

if ($Stop) {
    foreach ($svc in $Services) {
        foreach ($p in @(Get-ServiceProcess $svc)) {
            Stop-Process -Id $p.ProcessId -Force
            Write-Host "stopped $svc (pid $($p.ProcessId))"
        }
    }
    return
}

# 1. Environment ------------------------------------------------------------------------------
$EnvFile = Join-Path $Root '.env'
if (-not (Test-Path $EnvFile)) { throw "No .env in $Root. Copy .env.example to .env and fill it in." }
foreach ($line in Get-Content $EnvFile) {
    $t = $line.Trim()
    if ($t -eq '' -or $t.StartsWith('#') -or -not $t.Contains('=')) { continue }
    $key, $value = $t.Split('=', 2)
    $key = $key.Trim()
    $value = $value.Trim().Trim('"').Trim("'")
    if ($value -ne '') { Set-Item -Path "Env:$key" -Value $value }
}
$missing = @($Required | Where-Object { -not [Environment]::GetEnvironmentVariable($_) })
if ($missing.Count -gt 0) { throw "Missing in .env: $($missing -join ', ')" }

# 2. Infrastructure ---------------------------------------------------------------------------
if (-not $NoInfra) {
    $ErrorActionPreference = 'Continue'   # docker prints progress on stderr
    $existing = @(docker ps -a --format '{{.Names}}')
    if ($LASTEXITCODE -ne 0) { throw 'Docker is not reachable. Start Docker Desktop first.' }
    $infra = @('consul', 'kafka', 'redis')
    $present = @($infra | Where-Object { $existing -contains $_ })
    if ($present.Count -eq $infra.Count) {
        docker start @infra | Out-Null
    } elseif ($present.Count -eq 0) {
        docker compose -f (Join-Path $Root 'docker/infra-compose.yaml') up -d
    } else {
        if ($present.Count -gt 0) { docker start @present | Out-Null }
        $absent = @($infra | Where-Object { $present -notcontains $_ })
        docker compose -f (Join-Path $Root 'docker/infra-compose.yaml') up -d @absent
    }
    if ($LASTEXITCODE -ne 0) { throw 'Starting the infrastructure containers failed.' }
    $ErrorActionPreference = 'Stop'
    Write-Host 'infra: consul, kafka, redis up'
}

# 3. Build ------------------------------------------------------------------------------------
# mvnw.cmd 3.3.2 breaks when the user profile path contains a space, so prefer `mvn` on PATH,
# then a Maven the wrapper already downloaded, and only then the wrapper itself.
function Get-MavenCommand {
    $onPath = Get-Command mvn.cmd -ErrorAction SilentlyContinue
    if ($onPath) { return $onPath.Source }
    $dists = Join-Path $env:USERPROFILE '.m2/wrapper/dists'
    if (Test-Path $dists) {
        $found = Get-ChildItem $dists -Recurse -Filter mvn.cmd -ErrorAction SilentlyContinue |
            Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if ($found) { return $found.FullName }
    }
    return '.\mvnw.cmd'
}
$Mvn = $null
foreach ($svc in $Services) {
    $jar = Join-Path $Root "$svc/target/$svc-0.0.1-SNAPSHOT.jar"
    if ($Build -or -not (Test-Path $jar)) {
        if (@(Get-ServiceProcess $svc).Count -gt 0) {
            Write-Warning "$svc is running; not rebuilding its jar (stop it first with -Stop)."
            continue
        }
        if (-not $Mvn) { $Mvn = Get-MavenCommand }
        Write-Host "building $svc ..."
        Push-Location (Join-Path $Root $svc)
        # Native tools write warnings to stderr; don't let PowerShell 5.1 treat that as fatal.
        $ErrorActionPreference = 'Continue'
        try {
            & $Mvn -q package -DskipTests
            if ($LASTEXITCODE -ne 0) { throw "Build failed for $svc" }
        } finally { Pop-Location; $ErrorActionPreference = 'Stop' }
    }
}

# 4. Run --------------------------------------------------------------------------------------
$UdsDir = 'C:/Temp/jdk-uds'
New-Item -ItemType Directory -Force -Path $UdsDir | Out-Null
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$Java = 'java'
if ($env:JAVA_HOME) { $Java = Join-Path $env:JAVA_HOME 'bin/java.exe' }

foreach ($svc in $Services) {
    if (@(Get-ServiceProcess $svc).Count -gt 0) { Write-Host "$svc already running"; continue }
    $p = Start-Process -FilePath $Java -PassThru -WindowStyle Hidden `
        -WorkingDirectory (Join-Path $Root $svc) `
        -ArgumentList "-Djdk.net.unixdomain.tmpdir=$UdsDir", '-jar', "target/$svc-0.0.1-SNAPSHOT.jar" `
        -RedirectStandardOutput (Join-Path $LogDir "$svc.log") `
        -RedirectStandardError (Join-Path $LogDir "$svc.err.log")
    Write-Host "started $svc (pid $($p.Id)) -> logs/$svc.log"
    if ($svc -eq 'api-gateway') { Start-Sleep -Seconds 3 }  # let the gateway grab its port first
}

# Wait for the gateway (the other services register in Consul over the next ~30 s).
$deadline = (Get-Date).AddSeconds(120)
while ((Get-Date) -lt $deadline) {
    try {
        $h = Invoke-RestMethod -Uri 'http://localhost:8765/actuator/health' -TimeoutSec 3
        if ($h.status -eq 'UP') { Write-Host 'gateway UP at http://localhost:8765'; return }
    } catch { }
    Start-Sleep -Seconds 2
}
Write-Warning 'Gateway did not report UP within 120 s; see logs/api-gateway.log.'
