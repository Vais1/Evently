# Replace servers one at a time so they pick up the group's current launch template.
# The Learner Lab denies autoscaling:StartInstanceRefresh, so run this after a release apply.
# On timeout restore the launch setting only. Preserve every remaining server for recovery.
[CmdletBinding()]
param([string]$Group = 'evently', [ValidateRange(1,60)][int]$TimeoutMinutes = 10)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

function Get-Group {
    (aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names $Group --output json |
        ConvertFrom-Json).AutoScalingGroups[0]
}

function Test-FleetReady($Fleet) {
    if ($Fleet.LaunchTemplate.Version -ne $version -or
        $Fleet.LaunchTemplate.LaunchTemplateId -ne $template -or
        $Fleet.DesiredCapacity -lt 2 -or $Fleet.Instances.Count -ne $Fleet.DesiredCapacity -or
        $Fleet.TargetGroupARNs.Count -ne 2) { return $false }
    foreach ($node in $Fleet.Instances) {
        if ($node.LifecycleState -ne 'InService' -or $node.HealthStatus -ne 'Healthy' -or
            $node.LaunchTemplate.LaunchTemplateId -ne $template) { return $false }
    }
    foreach ($target in $Fleet.TargetGroupARNs) {
        $health = aws elbv2 describe-target-health --target-group-arn $target --output json | ConvertFrom-Json
        $healthy = @($health.TargetHealthDescriptions | Where-Object { $_.TargetHealth.State -eq 'healthy' } | ForEach-Object { $_.Target.Id })
        foreach ($id in $Fleet.Instances.InstanceId) {
            if ($id -notin $healthy) { return $false }
        }
    }
    return $true
}

function Wait-Replaced([string]$Gone) {
    $deadline = (Get-Date).AddMinutes($TimeoutMinutes)
    while ((Get-Date) -lt $deadline) {
        Start-Sleep 15
        $g = Get-Group
        if ($Gone -notin $g.Instances.InstanceId -and (Test-FleetReady $g)) { return $true }
    }
    return $false
}

$start = Get-Group
$version = $start.LaunchTemplate.Version
$template = $start.LaunchTemplate.LaunchTemplateId
if (!$template -or $version -notmatch '^[1-9][0-9]*$' -or !(Test-FleetReady $start)) { throw 'Expected a healthy fleet with a pinned template.' }
$old = @($start.Instances | Where-Object { $_.LaunchTemplate.Version -ne $version })
if (!$old) { "All servers already use template version $version."; return }

$previous = @($old | ForEach-Object { $_.LaunchTemplate.Version } | Sort-Object -Unique)
if ($previous.Count -ne 1 -or $previous[0] -notmatch '^[1-9][0-9]*$') { throw 'No unambiguous fallback version.' }
foreach ($instance in $old) {
    $current = Get-Group
    if ($instance.InstanceId -notin $current.Instances.InstanceId -or !(Test-FleetReady $current)) { throw 'Fleet changed. Recheck health before continuing.' }
    "$(Get-Date -Format HH:mm:ss) replacing $($instance.InstanceId) (version $($instance.LaunchTemplate.Version) to $version)"
    aws autoscaling terminate-instance-in-auto-scaling-group --instance-id $instance.InstanceId --no-should-decrement-desired-capacity --output text | Out-Null
    if (!(Wait-Replaced $instance.InstanceId)) {
        $current = Get-Group
        if ($current.LaunchTemplate.Version -ne $version -or $current.LaunchTemplate.LaunchTemplateId -ne $template) {
            throw 'Launch template changed during rollout. Stopping without rollback.'
        }
        aws autoscaling update-auto-scaling-group --auto-scaling-group-name $Group --launch-template "LaunchTemplateId=$template,Version=$($previous[0])"
        throw "Timed out. Requested version $($previous[0]) for future launches only. Inspect both target groups and reconcile Terraform before resuming."
    }
    "$(Get-Date -Format HH:mm:ss) healthy"
}
$final = Get-Group
if (!(Test-FleetReady $final) -or ($final.Instances | Where-Object { $_.LaunchTemplate.Version -ne $version })) { throw 'Rollout incomplete.' }
"Done. All servers use template version $version."
