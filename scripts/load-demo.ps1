<#
.SYNOPSIS
  Loads the demo question bank (frontend/demo/questions.json and quizzes.json) and builds the demo quizzes.

.DESCRIPTION
  Signs in through the gateway as an admin, dry-runs the import, imports the 28 demo questions
  (categories "Demo: ..."), then creates four demo quizzes that cover MCQ, MSQ and NAT,
  KaTeX, code blocks, Markdown, a time limit and negative marking.
  Safe to run again: questions are skipped when the demo categories already exist, and
  quizzes are skipped when one with the same title exists. The stack must be running.

  The account needs ROLE_ADMIN (see README, "Admin"). The password is prompted for;
  for unattended runs set $env:QP_PASSWORD instead.

.EXAMPLE
  .\scripts\load-demo.ps1 -Username alice
  .\scripts\load-demo.ps1 -Username alice -ApiUrl http://localhost:8765
#>
param(
    [Parameter(Mandatory = $true)][string]$Username,
    [string]$ApiUrl = 'http://localhost:8765'
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$File = Join-Path $Root 'frontend/demo/questions.json'

$Quizzes = [System.IO.File]::ReadAllText((Join-Path $Root 'frontend/demo/quizzes.json'), [System.Text.Encoding]::UTF8) | ConvertFrom-Json

if ($env:QP_PASSWORD) {
    $password = $env:QP_PASSWORD
} else {
    $secure = Read-Host "Password for $Username" -AsSecureString
    $password = [System.Net.NetworkCredential]::new('', $secure).Password
}

function Invoke-Api([string]$Method, [string]$Path, $Body, [hashtable]$Headers = @{}) {
    $params = @{ Method = $Method; Uri = "$ApiUrl$Path"; Headers = $Headers; ContentType = 'application/json; charset=utf-8' }
    if ($null -ne $Body) {
        $json = if ($Body -is [string]) { $Body } else { $Body | ConvertTo-Json -Depth 10 }
        $params.Body = [System.Text.Encoding]::UTF8.GetBytes($json)
    }
    Invoke-RestMethod @params
}

$login = Invoke-Api POST '/auth/login' @{ username = $Username; password = $password }
$auth = @{ Authorization = "Bearer $($login.token)" }
$password = $null

# Questions: skip when the demo categories are already there
# Assign first: Invoke-RestMethod emits a JSON array as one object, and piping the variable unrolls it
$categories = Invoke-Api GET '/question/categories' $null $auth
$present = @($categories | Where-Object { $_.category -like 'Demo: *' } | ForEach-Object { $_.category })
if ($present.Count -gt 0) {
    Write-Host "Demo questions already loaded ($($present -join ', ')); skipping the import."
} else {
    $raw = [System.IO.File]::ReadAllText($File, [System.Text.Encoding]::UTF8)
    $check = Invoke-Api POST '/question/import?dryRun=true' $raw $auth
    if ($check.errors.Count -gt 0) {
        $check.errors | ForEach-Object { Write-Host "  #$($_.index + 1): $($_.message)" }
        throw "Dry run failed: $($check.message)"
    }
    $result = Invoke-Api POST '/question/import' $raw $auth
    Write-Host $result.message
}

# Quizzes: skip titles that exist
$all = Invoke-Api GET '/quiz/all' $null $auth
$existing = @($all | ForEach-Object { $_.title })
foreach ($q in $Quizzes) {
    if ($existing -contains $q.title) {
        Write-Host "Quiz '$($q.title)' exists; skipping."
        continue
    }
    $quiz = Invoke-Api POST '/quiz/create' $q $auth
    Write-Host "Created quiz $($quiz.id): $($q.title)"
}
