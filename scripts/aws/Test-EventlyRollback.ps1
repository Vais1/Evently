# Offline simulation of a failed second replacement. No AWS CLI calls.
$ErrorActionPreference = 'Stop'
$state = @{ removed = @(); fallback = ''; time = Get-Date }
function Get-Date { $state.time }
function Start-Sleep { $state.time = $state.time.AddMinutes(1) }
function aws {
    switch ($args[1]) {
        'describe-auto-scaling-groups' {
            $nodes = foreach ($id in 'a','b') {
                $new = $id -in $state.removed
                @{ InstanceId = if ($new) { "new-$id" } else { $id }
                   LifecycleState = 'InService'; HealthStatus = 'Healthy'
                   LaunchTemplate = @{ LaunchTemplateId = 'lt-test'; Version = if ($new) { '2' } else { '1' } } }
            }
            @{ AutoScalingGroups = @(@{ LaunchTemplate = @{ LaunchTemplateId = 'lt-test'; Version = '2' }
                DesiredCapacity = 2; Instances = $nodes; TargetGroupARNs = @('web','api') }) } | ConvertTo-Json -Depth 8
        }
        'describe-target-health' {
            $targets = foreach ($id in 'a','b','new-a','new-b') {
                if ($id -eq 'new-b' -and $args[3] -eq 'api') { continue }
                @{ Target = @{ Id = $id }; TargetHealth = @{ State = 'healthy' } }
            }
            @{ TargetHealthDescriptions = $targets } | ConvertTo-Json -Depth 6
        }
        'terminate-instance-in-auto-scaling-group' { $state.removed += $args[3] }
        'update-auto-scaling-group' { $state.fallback = $args[-1] }
        default { throw 'Unexpected call' }
    }
}
try {
    & "$PSScriptRoot/Update-EventlyServers.ps1" -TimeoutMinutes 2
    throw 'Expected timeout'
} catch {
    if ($_.Exception.Message -notlike 'Timed out.*') { throw }
}
if (($state.removed -join ',') -ne 'a,b' -or $state.fallback -ne 'LaunchTemplateId=lt-test,Version=1') {
    throw 'Rollback removed additional servers or selected the wrong template'
}
