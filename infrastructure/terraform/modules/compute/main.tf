variable "subnets" { type = list(string) }
variable "instance_sg" { type = string }
variable "targets" { type = list(string) }
variable "profile" { type = string }
variable "ami_id" { type = string }
variable "detailed_monitoring" { type = bool }
variable "user_data" { type = string }

resource "aws_launch_template" "app" {
  name_prefix   = "evently-"
  image_id      = var.ami_id
  instance_type = "t3a.small"
  user_data     = base64encode(var.user_data)
  iam_instance_profile { name = var.profile }
  network_interfaces {
    device_index                = 0
    associate_public_ip_address = true
    delete_on_termination       = true
    security_groups             = [var.instance_sg]
  }
  block_device_mappings {
    device_name = "/dev/xvda"
    ebs {
      encrypted             = true
      volume_size           = 8
      volume_type           = "gp3"
      delete_on_termination = true
    }
  }
  metadata_options {
    http_tokens                 = "required"
    http_endpoint               = "enabled"
    http_put_response_hop_limit = 1
  }
  monitoring { enabled = var.detailed_monitoring }
  tag_specifications {
    resource_type = "volume"
    tags          = { Project = "Evently" }
  }
}
resource "aws_autoscaling_group" "app" {
  name                      = "evently"
  min_size                  = 2
  desired_capacity          = 2
  max_size                  = 3
  health_check_type         = "ELB"
  health_check_grace_period = 180
  default_instance_warmup   = 180
  vpc_zone_identifier       = var.subnets
  target_group_arns         = var.targets
  launch_template {
    id      = aws_launch_template.app.id
    version = aws_launch_template.app.latest_version
  }
  instance_refresh {
    strategy = "Rolling"
    preferences {
      min_healthy_percentage = 50
      instance_warmup        = 180
      auto_rollback          = true
    }
  }
  tag {
    key                 = "Name"
    value               = "evently"
    propagate_at_launch = true
  }
  lifecycle { ignore_changes = [desired_capacity] }
}
resource "aws_autoscaling_policy" "cpu" {
  name                   = "evently-target-cpu"
  autoscaling_group_name = aws_autoscaling_group.app.name
  policy_type            = "TargetTrackingScaling"
  target_tracking_configuration {
    target_value = 50
    predefined_metric_specification { predefined_metric_type = "ASGAverageCPUUtilization" }
  }
}
output "name" { value = aws_autoscaling_group.app.name }
