variable "vpc_id" { type = string }
variable "subnets" { type = list(string) }
variable "alb_sg" { type = string }
variable "certificate_arn" { type = string }
resource "aws_lb" "public" {
  name                       = "evently"
  internal                   = false
  load_balancer_type         = "application"
  subnets                    = var.subnets
  security_groups            = [var.alb_sg]
  drop_invalid_header_fields = true
}
resource "aws_lb_target_group" "app" {
  for_each             = { web = { port = 3000, path = "/healthz" }, api = { port = 4000, path = "/api/health" } }
  name                 = "evently-${each.key}"
  port                 = each.value.port
  protocol             = "HTTP"
  vpc_id               = var.vpc_id
  target_type          = "instance"
  deregistration_delay = 30
  health_check {
    path                = each.value.path
    matcher             = "200"
    interval            = 15
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }
}
resource "aws_lb_listener" "redirect" {
  load_balancer_arn = aws_lb.public.arn
  port              = 80
  protocol          = "HTTP"
  default_action {
    type = "redirect"
    redirect {
      protocol    = "HTTPS"
      port        = "443"
      status_code = "HTTP_301"
    }
  }
}
resource "aws_lb_listener" "secure" {
  load_balancer_arn = aws_lb.public.arn
  port              = 443
  protocol          = "HTTPS"
  certificate_arn   = var.certificate_arn
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.app["web"].arn
  }
}
resource "aws_lb_listener_rule" "api" {
  listener_arn = aws_lb_listener.secure.arn
  priority     = 10
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.app["api"].arn
  }
  condition {
    path_pattern { values = ["/api/*"] }
  }
}
output "target_arns" {
  value      = [for group in aws_lb_target_group.app : group.arn]
  depends_on = [aws_lb_listener_rule.api]
}
output "targets" { value = { for name, group in aws_lb_target_group.app : name => group.arn_suffix } }
output "lb" { value = aws_lb.public.arn_suffix }
output "dns" { value = aws_lb.public.dns_name }
