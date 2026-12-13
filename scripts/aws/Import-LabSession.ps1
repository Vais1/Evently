# Read the Learner Lab "AWS Details" panel from an open browser window and save it in the
# same DPAPI record that Evently-Lab.ps1 uses. Key values are never printed.
# List mode prints only short, non-secret page labels with their element tokens.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][int]$ProcessId,
    [Parameter(Mandatory)][long]$WindowId,
    [ValidateSet('List','Import')][string]$Mode = 'List',
    [string]$Match = 'AWS Details|Start Lab|End Lab|^Show$|Used \$|^\d\d:\d\d(:\d\d)?$',
    [string]$Click,
    [int]$MaxLength = 90
)
$ErrorActionPreference = 'Stop'

function Invoke-Cua([string]$Tool, [hashtable]$Arguments) {
    $Arguments.session = 'evently'
    $raw = ($Arguments | ConvertTo-Json -Compress) | cua-driver call $Tool
    if ($LASTEXITCODE -ne 0) { throw "cua-driver $Tool failed." }
    return ($raw -join "`n")
}

if ($Click) {
    $null = Invoke-Cua 'click' @{ pid = $ProcessId; element_token = $Click }
    return 'clicked'
}

$state = Invoke-Cua 'get_window_state' @{
    pid = $ProcessId; window_id = $WindowId; full_output = $true; include_screenshot = $false
    max_elements = 5000; timeout_ms = 30000
} | ConvertFrom-Json
$rows = @($state.elements) + @($state.observations) | Where-Object { $_ }

if ($Mode -eq 'List') {
    foreach ($row in $rows) {
        $label = "$($row.label)"
        if ($label.Length -le $MaxLength -and $label -match $Match -and $label -notmatch 'aws_|ASIA|GOCSPX|\S{60,}') {
            "$($row.element_token) $($row.role) $label"
        }
    }
    "rows=$($rows.Count)"
    return
}

$text = ($rows | ForEach-Object { "$($_.label)"; "$($_.value)" }) -join "`n"
$patterns = @{
    Id     = 'aws_access_key_id\s*=\s*(ASIA[A-Z0-9]{16})'
    Secret = 'aws_secret_access_key\s*=\s*([A-Za-z0-9/+]{40})'
    Token  = 'aws_session_token\s*=\s*([A-Za-z0-9/+=]{100,})'
}
$keys = [ordered]@{}
foreach ($name in 'Id','Secret','Token') {
    $found = [regex]::Match($text, $patterns[$name])
    if (!$found.Success) { throw "Field $name not visible. Open AWS Details and show the AWS CLI block." }
    $keys[$name] = ConvertTo-SecureString $found.Groups[1].Value -AsPlainText -Force
}
$store = Join-Path $env:LOCALAPPDATA 'Evently\Aws'
New-Item -ItemType Directory -Force -Path $store | Out-Null
[pscustomobject]$keys | Export-Clixml -LiteralPath (Join-Path $store 'learner.xml.new')
[IO.File]::Move((Join-Path $store 'learner.xml.new'), (Join-Path $store 'learner.xml'), $true)
'Session saved (DPAPI, current user). No values printed.'
