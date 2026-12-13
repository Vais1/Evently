# Replace servers one at a time so they pick up the group's current launch template.
# The Learner Lab denies autoscaling:StartInstanceRefresh, so run this after a release apply.
# A replacement that does not become healthy rolls the group back to the previous version.
[CmdletBinding()]
param([string]$Group = 'evently', [int]$TimeoutMinutes = 10)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

function Get-Group {
    (aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names $Group --output json |
        ConvertFrom-Json).AutoScalingGroups[0]
}

function Wait-Replaced([string]$Gone) {
    $deadline = (Get-Date).AddMinutes($TimeoutMinutes)
    while ((Get-Date) -lt $deadline) {
        Start-Sleep 15
        $g = Get-Group
        if ($g.Instances.InstanceId -contains $Gone) { continue }
        if (@($g.Instances | Where-Object LifecycleState -EQ 'InService').Count -lt $g.DesiredCapacity) { continue }
        $short = $g.TargetGroupARNs | Where-Object {
            [int](aws elbv2 describe-target-health --target-group-arn $_ --query 'length(TargetHealthDescriptions[?TargetHealth.State==`healthy`])' --output text) -lt $g.DesiredCapacity
        }
        if (!$short) { return $true }
    }
    return $false
}

$start = Get-Group
$version = $start.LaunchTemplate.Version
$old = @($start.Instances | Where-Object { $_.LaunchTemplate.Version -ne $version })
if (!$old) { "All servers already use template version $version."; return }

foreach ($instance in $old) {
    "$(Get-Date -Format HH:mm:ss) replacing $($instance.InstanceId) (version $($instance.LaunchTemplate.Version) to $version)"
    aws autoscaling terminate-instance-in-auto-scaling-group --instance-id $instance.InstanceId --no-should-decrement-desired-capacity --output text | Out-Null
    if (!(Wait-Replaced $instance.InstanceId)) {
        aws autoscaling update-auto-scaling-group --auto-scaling-group-name $Group --launch-template "LaunchTemplateId=$($start.LaunchTemplate.LaunchTemplateId),Version=$($instance.LaunchTemplate.Version)"
        foreach ($bad in (Get-Group).Instances | Where-Object { $_.LaunchTemplate.Version -eq $version }) {
            aws autoscaling terminate-instance-in-auto-scaling-group --instance-id $bad.InstanceId --no-should-decrement-desired-capacity --output text | Out-Null
        }
        throw "Version $version did not become healthy. The group is back on version $($instance.LaunchTemplate.Version)."
    }
    "$(Get-Date -Format HH:mm:ss) healthy"
}
"Done. All servers use template version $version."
