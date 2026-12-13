# Invoke with pwsh -NoProfile -File. Never pass keys as arguments.
[CmdletBinding()]
param([Parameter(Mandatory)][ValidateSet('Connect','Inspect','Proxy','Docs','Shell')][string]$Mode)
$ErrorActionPreference = 'Stop'
if (!$IsWindows -or $MyInvocation.InvocationName -eq '.') { throw 'Use a new PowerShell 7 process on Windows.' }

$store = Join-Path $env:LOCALAPPDATA 'Evently\Aws'
$session = Join-Path $store 'learner.xml'
$aws = Join-Path $env:LOCALAPPDATA 'Programs\Amazon\AWSCLIV2\aws.exe'
if (!(Test-Path $aws)) { $aws = (Get-Command aws.exe).Source }
$uvx = Join-Path $HOME '.local\bin\uvx.exe'
if (!(Test-Path $uvx)) { $uvx = (Get-Command uvx.exe).Source }

# Never pick up credentials, profiles, custom endpoints or metadata from another account.
Get-ChildItem Env:AWS_* | ForEach-Object { Remove-Item -LiteralPath "Env:$($_.Name)" }
$env:AWS_REGION = $env:AWS_DEFAULT_REGION = 'us-east-1'
$env:AWS_EC2_METADATA_DISABLED = 'true'
$env:AWS_CONFIG_FILE = Join-Path $store 'unused-config'
$env:AWS_SHARED_CREDENTIALS_FILE = Join-Path $store 'unused-credentials'
$env:AWS_IGNORE_CONFIGURED_ENDPOINT_URLS = 'true'
$env:AWS_CLI_AUTO_PROMPT = 'off'
$env:AWS_PAGER = ''
$env:AWS_MAX_ATTEMPTS = '2'
$env:AWS_STS_REGIONAL_ENDPOINTS = 'regional'
$env:PATH = "$(Split-Path $aws);$(Split-Path $uvx);$env:PATH"

function Invoke-LabRead {
    param([string]$Label,[string[]]$Operation,[string]$Query)
    $output = & $aws @Operation --region us-east-1 --no-cli-pager --output json --query $Query --cli-connect-timeout 8 --cli-read-timeout 20 2>&1
    if ($LASTEXITCODE -ne 0) {
        $reason = if ("$output" -match '\(([A-Za-z.]+)\) when calling') { $Matches[1] } else { 'unavailable' }
        Write-Host "$Label - $reason"
        if ($Label -eq 'Identity' -or $reason -match 'ExpiredToken|InvalidClientTokenId') {
            throw 'Session not verified. Check the active lab and refresh all three fields.'
        }
        return
    }
    if ($Label -eq 'Identity') {
        $identity = ($output -join ' ') | ConvertFrom-Json
        if ($identity.Arn -notmatch '^arn:aws:sts::[0-9]{12}:assumed-role/([A-Za-z0-9+=,.@_-]+)/') {
            throw 'Expected a temporary assumed-role Lab identity. Stop and verify the account locally.'
        }
        $script:callerRole = $Matches[1]
        $script:account = $identity.Account
        Write-Host "Account $account, role $callerRole"
        return
    }
    Write-Host "$Label - $output"
}

$docs = $Mode -eq 'Docs' -or ($Mode -eq 'Proxy' -and !(Test-Path $session))
if (!$docs) {
    if ($Mode -eq 'Connect') {
        if ([Console]::IsInputRedirected) { throw 'Enter credentials in a private local console.' }
        $keys = [pscustomobject]@{
            Id = Read-Host 'Lab Access Key ID' -AsSecureString
            Secret = Read-Host 'Lab Secret Access Key' -AsSecureString
            Token = Read-Host 'Lab Session Token' -AsSecureString
        }
    } elseif (Test-Path $session) {
        $keys = Import-Clixml -LiteralPath $session
    } else { throw 'No Evently Lab session. Run Connect locally first.' }
    foreach ($key in @($keys.Id,$keys.Secret,$keys.Token)) {
        if ($key -isnot [securestring] -or !$key.Length) { throw 'All three Lab fields are required.' }
    }
    $env:AWS_ACCESS_KEY_ID = ConvertFrom-SecureString $keys.Id -AsPlainText
    $env:AWS_SECRET_ACCESS_KEY = ConvertFrom-SecureString $keys.Secret -AsPlainText
    $env:AWS_SESSION_TOKEN = ConvertFrom-SecureString $keys.Token -AsPlainText
    if ($env:AWS_ACCESS_KEY_ID -cnotmatch '^ASIA[A-Z0-9]{16}$') { throw 'Expected an AWS STS temporary access key.' }
}
if ($Mode -in 'Proxy','Docs') {
    $arguments = @('mcp-proxy-for-aws-cli@1.8.0','https://aws-mcp.us-east-1.api.aws/mcp',
        '--region','us-east-1','--metadata','AWS_REGION=us-east-1','--read-only','--disable-telemetry','--log-level','CRITICAL')
    if ($docs) { $arguments += '--skip-auth' }
    & $uvx --quiet @arguments
    exit $LASTEXITCODE
}

Invoke-LabRead 'Identity' @('sts','get-caller-identity') '{Account:Account,Arn:Arn}'
if ($Mode -eq 'Shell') {
    Write-Host 'Temporary Lab credentials in this process. Use only approved reads. Exit when finished.'
    return
}
if ($Mode -eq 'Connect') {
    if ((Read-Host 'Confirm this is the active Learner Lab account (type yes)') -ne 'yes') {
        throw 'Account not confirmed. No credentials saved.'
    }
    New-Item -ItemType Directory -Force -Path $store | Out-Null
    # SecureString properties are DPAPI-encrypted by Windows for this user and computer.
    $keys | Export-Clixml -LiteralPath "$session.new"
    [IO.File]::Move("$session.new",$session,$true)
    Write-Host 'Session refreshed. Reconnect the AWS MCP server in existing agents.'
}

Invoke-LabRead 'Enabled regions' @('ec2','describe-regions') 'Regions[].RegionName'
Invoke-LabRead 'Available AZs' @('ec2','describe-availability-zones') "AvailabilityZones[?State=='available'].ZoneName"
Invoke-LabRead 't3a.small offerings' @('ec2','describe-instance-type-offerings','--location-type','availability-zone','--filters','Name=instance-type,Values=t3a.small') 'InstanceTypeOfferings[].Location'
if ($callerRole -ne 'LabRole') {
    Invoke-LabRead 'Operator managed policies' @('iam','list-attached-role-policies','--role-name',$callerRole) 'AttachedPolicies[].PolicyName'
    Invoke-LabRead 'Operator inline policy count' @('iam','list-role-policies','--role-name',$callerRole) 'length(PolicyNames)'
}
Invoke-LabRead 'Lab role' @('iam','get-role','--role-name','LabRole') 'Role.RoleName'
Invoke-LabRead 'Profile roles' @('iam','get-instance-profile','--instance-profile-name','LabInstanceProfile') 'InstanceProfile.Roles[].RoleName'
Invoke-LabRead 'LabRole managed policies' @('iam','list-attached-role-policies','--role-name','LabRole') 'AttachedPolicies[].PolicyName'
Invoke-LabRead 'LabRole inline policy count' @('iam','list-role-policies','--role-name','LabRole') 'length(PolicyNames)'
Invoke-LabRead 'VPC CIDRs' @('ec2','describe-vpcs') 'Vpcs[].CidrBlock'
Invoke-LabRead 'Subnet count' @('ec2','describe-subnets') 'length(Subnets)'
Invoke-LabRead 'Gateway endpoints' @('ec2','describe-vpc-endpoints') "VpcEndpoints[?VpcEndpointType=='Gateway'].ServiceName"
Invoke-LabRead 'Available gateway services' @('ec2','describe-vpc-endpoint-services','--filters','Name=service-type,Values=Gateway') 'ServiceNames'
Invoke-LabRead 'EC2 states' @('ec2','describe-instances') 'Reservations[].Instances[].State.Name'
Invoke-LabRead 'Launch template count' @('ec2','describe-launch-templates') 'length(LaunchTemplates)'
Invoke-LabRead 'Load balancer types' @('elbv2','describe-load-balancers') 'LoadBalancers[].Type'
Invoke-LabRead 'Target group count' @('elbv2','describe-target-groups') 'length(TargetGroups)'
Invoke-LabRead 'ASG desired sizes' @('autoscaling','describe-auto-scaling-groups') 'AutoScalingGroups[].DesiredCapacity'
Invoke-LabRead 'DynamoDB' @('dynamodb','list-tables') "{Count:length(TableNames),Evently:contains(TableNames,'EventlyData')}"
Invoke-LabRead 'Bucket count' @('s3api','list-buckets') 'length(Buckets)'
Invoke-LabRead 'CloudWatch alarm count' @('cloudwatch','describe-alarms') 'length(MetricAlarms)'
Invoke-LabRead 'Log group count' @('logs','describe-log-groups') 'length(logGroups)'
Invoke-LabRead 'SSM managed node states' @('ssm','describe-instance-information') 'InstanceInformationList[].PingStatus'
Invoke-LabRead 'Active SSM session count' @('ssm','describe-sessions','--state','Active') 'length(Sessions)'
Invoke-LabRead 'ACM certificate states' @('acm','list-certificates') 'CertificateSummaryList[].Status'
foreach ($service in 'ec2','elasticloadbalancing','autoscaling','vpc') {
    Invoke-LabRead "$service applied quotas" @('service-quotas','list-service-quotas','--service-code',$service) "Quotas[?contains(QuotaName,'Standard (') || contains(QuotaName,'Application Load Balancers') || contains(QuotaName,'Auto Scaling groups') || contains(QuotaName,'VPCs per Region')].[QuotaName,Value]"
}
Write-Host 'Check remaining credit and session time in AWS Academy. List access does not establish write permissions.'
Remove-Item Env:AWS_ACCESS_KEY_ID,Env:AWS_SECRET_ACCESS_KEY,Env:AWS_SESSION_TOKEN
& python "$PSScriptRoot/probe-mcp.py" --signed --account $account
exit $LASTEXITCODE
