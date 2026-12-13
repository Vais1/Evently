$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'Evently/native'
New-Item -ItemType Directory -Force "$dir" | Out-Null
Set-Location $dir
function Install-Archive($url,$checksum,$file) {
    Invoke-WebRequest $url -OutFile $file
    $digest = ((Invoke-RestMethod $checksum) -split '\s+')[0]
    if ((Get-FileHash $file).Hash -ne $digest) { throw "Invalid checksum for $file" }
    tar.exe -xf $file
    if ($LASTEXITCODE) { throw "Could not extract $file" }
}
$java = Get-ChildItem 'jdk21*/bin/java.exe' | Select-Object -First 1
if (!$java) {
    $archive = 'amazon-corretto-21-x64-windows-jdk.zip'
    Install-Archive "https://corretto.aws/downloads/latest/$archive" "https://corretto.aws/downloads/latest_sha256/$archive" 'jdk.zip'
    $java = Get-ChildItem 'jdk21*/bin/java.exe' | Select-Object -First 1
}
New-Item -ItemType Directory -Force v3/data | Out-Null
Set-Location v3
if (!(Test-Path DynamoDBLocal.jar)) {
    $url = 'https://d1ni2b6xgvw0s0.cloudfront.net/v3.x/dynamodb_local_latest.zip'
    Install-Archive $url "$url.sha256" 'db.zip'
}
$port = 8000
if($env:DYNAMODB_LOCAL_PORT){$port=[int]$env:DYNAMODB_LOCAL_PORT}
& $java.FullName '-Djava.library.path=./DynamoDBLocal_lib' -jar DynamoDBLocal.jar -sharedDb -disableTelemetry -dbPath data -port $port
exit $LASTEXITCODE

