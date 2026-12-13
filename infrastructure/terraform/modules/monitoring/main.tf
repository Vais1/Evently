variable "asg" { type = string }
variable "lb" { type = string }
variable "targets" { type = map(string) }
resource "aws_cloudwatch_metric_alarm" "cpu" {
  alarm_name          = "evently-high-cpu"
  comparison_operator = "GreaterThanThreshold"
  threshold           = 70
  evaluation_periods  = 1
  period              = 300
  statistic           = "Average"
  namespace           = "AWS/EC2"
  metric_name         = "CPUUtilization"
  dimensions          = { AutoScalingGroupName = var.asg }
  treat_missing_data  = "missing"
}
resource "aws_cloudwatch_metric_alarm" "health" {
  alarm_name          = "evently-unhealthy"
  comparison_operator = "GreaterThanOrEqualToThreshold"
  threshold           = 1
  evaluation_periods  = 2
  datapoints_to_alarm = 2
  treat_missing_data  = "missing"
  dynamic "metric_query" {
    for_each = var.targets
    content {
      id          = metric_query.key
      return_data = false
      metric {
        namespace   = "AWS/ApplicationELB"
        metric_name = "UnHealthyHostCount"
        dimensions  = { LoadBalancer = var.lb, TargetGroup = metric_query.value }
        stat        = "Maximum"
        period      = 60
      }
    }
  }
  metric_query {
    id          = "worst"
    expression  = "MAX([api,web])"
    return_data = true
  }
}
locals {
  charts = {
    CPUUtilization            = ["AWS/EC2", "Average"]
    CPUCreditBalance          = ["AWS/EC2", "Minimum"]
    RequestCount              = ["AWS/ApplicationELB", "Sum"]
    TargetResponseTime        = ["AWS/ApplicationELB", "Average"]
    HTTPCode_Target_5XX_Count = ["AWS/ApplicationELB", "Sum"]
    HealthyHostCount          = ["AWS/ApplicationELB", "Minimum"]
    UnHealthyHostCount        = ["AWS/ApplicationELB", "Maximum"]
  }
}
resource "aws_cloudwatch_dashboard" "app" {
  dashboard_name = "evently"
  dashboard_body = jsonencode({ widgets = [for name, chart in local.charts : {
    type = "metric", width = 12, height = 6
    properties = {
      title   = name, view = "timeSeries", region = "us-east-1", stat = chart[1], period = chart[0] == "AWS/EC2" ? 300 : 60
      metrics = chart[0] == "AWS/EC2" ? [[chart[0], name, "AutoScalingGroupName", var.asg]] : [for target in values(var.targets) : [chart[0], name, "LoadBalancer", var.lb, "TargetGroup", target]]
    }
  }] })
}
