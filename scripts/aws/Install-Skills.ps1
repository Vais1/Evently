# Run in a separate pwsh process. The AWS CLI's skill installer is global-only.
$ErrorActionPreference = 'Stop'
if (!$IsWindows -or $MyInvocation.InvocationName -eq '.') { throw 'Use pwsh -NoProfile -File on Windows.' }
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$manifest = Get-Content "$PSScriptRoot/skills.json" -Raw | ConvertFrom-Json -AsHashtable
$stage = Join-Path $env:LOCALAPPDATA 'Evently/Aws/stage'
$source = Join-Path $stage '.claude/skills'
New-Item -ItemType Directory -Force -Path $source | Out-Null
$env:HOME = $env:USERPROFILE = $stage
Get-ChildItem Env:AWS_* | ForEach-Object { Remove-Item -LiteralPath "Env:$($_.Name)" }
$env:AWS_DEFAULT_REGION = 'us-east-1'
$env:AWS_EC2_METADATA_DISABLED = 'true'
$env:AWS_PAGER = ''
foreach ($name in $manifest.Keys) {
    $version = $manifest[$name]
    $skill = Join-Path $source $name
    if (!(Test-Path "$skill/SKILL.md")) {
        aws agent-toolkit add-skill --agent claude-code --skill-name $name --skill-version $version
        if ($LASTEXITCODE) { throw "Download failed for $name" }
    }
    foreach ($folder in @($skill,"$root/.claude/skills/$name","$root/.agents/skills/$name")) {
        if (!(Test-Path $folder)) { Copy-Item -LiteralPath $skill -Destination $folder -Recurse }
        if ((Get-Content "$folder/.aws-skill-metadata" -Raw | ConvertFrom-Json).version -ne $version -or
            !(Select-String -LiteralPath "$folder/SKILL.md" -Pattern "^name: $name$" -Quiet)) {
            throw "Review existing $folder before replacing it."
        }
        foreach ($file in Get-ChildItem $skill -Recurse -File -Force) {
            $dest = Join-Path $folder ([IO.Path]::GetRelativePath($skill, $file.FullName))
            if ((Get-FileHash $file.FullName).Hash -ne (Get-FileHash $dest).Hash) {
                throw "Local change detected in $dest. No overwrite attempted."
            }
        }
    }
    Write-Host "$name $version verified for Claude and Codex"
}
