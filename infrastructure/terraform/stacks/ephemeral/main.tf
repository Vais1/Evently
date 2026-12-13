variable "zones" {
  type        = list(string)
  description = "Two distinct verified us-east-1 Availability Zones offering t3a.small."
  validation {
    condition     = length(distinct(var.zones)) == 2 && length(var.zones) == 2 && alltrue([for z in var.zones : can(regex("^us-east-1[a-z]$", z))])
    error_message = "Choose two distinct AZs in us-east-1."
  }
}
variable "domain" {
  type = string
  validation {
    condition     = length(var.domain) <= 253 && can(regex("[.][a-z]{2,}$", var.domain)) && alltrue([for label in split(".", var.domain) : can(regex("^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$", label))])
    error_message = "Supply the public DNS hostname only."
  }
}
variable "certificate_arn" {
  type = string
  validation {
    condition     = can(regex("^arn:aws:acm:us-east-1:${var.account_id}:certificate/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$", var.certificate_arn))
    error_message = "Supply an issued ACM certificate in this account and us-east-1."
  }
}
variable "bucket_name" {
  type = string
  validation {
    condition     = can(regex("^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$", var.bucket_name))
    error_message = "Pass the private bucket output of the persistent stack."
  }
}
variable "release" {
  type = string
  validation {
    condition     = can(regex("^[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,79}$", var.release))
    error_message = "Use an immutable release identifier."
  }
}
variable "release_sha256" {
  type = string
  validation {
    condition     = can(regex("^[A-Fa-f0-9]{64}$", var.release_sha256))
    error_message = "Supply the reviewed SHA256 of the Linux archive."
  }
}
variable "ami_id" {
  type        = string
  description = "Reviewed Amazon Linux 2023 x86_64 AMI in us-east-1."
  validation {
    condition     = can(regex("^ami-[0-9a-f]{17}$", var.ami_id))
    error_message = "Use an approved Amazon Linux 2023 AMI ID."
  }
}
variable "lab_profile_approved" {
  type        = bool
  default     = false
  description = "Only true after LL-1 review, profile verification and explicit approval."
}
variable "detailed_monitoring" {
  type        = bool
  default     = false
  description = "Enable only for budgeted scaling tests."
}
data "aws_iam_instance_profile" "lab" {
  name = "LabInstanceProfile"
  lifecycle {
    postcondition {
      condition     = var.lab_profile_approved && self.role_name == "LabRole"
      error_message = "LL-1 unresolved or profile is not bound to LabRole. Do not provision."
    }
  }
}
module "network" {
  source = "../../modules/network"
  zones  = var.zones
}
module "edge" {
  source          = "../../modules/edge"
  vpc_id          = module.network.vpc_id
  subnets         = module.network.subnets
  alb_sg          = module.network.alb_sg
  certificate_arn = var.certificate_arn
}
resource "aws_cloudwatch_log_group" "app" {
  for_each          = toset(["web", "api"])
  name              = "/evently/${each.key}"
  retention_in_days = 7
}
module "compute" {
  source              = "../../modules/compute"
  subnets             = module.network.subnets
  instance_sg         = module.network.instance_sg
  targets             = module.edge.target_arns
  profile             = data.aws_iam_instance_profile.lab.name
  ami_id              = var.ami_id
  detailed_monitoring = var.detailed_monitoring
  user_data = templatefile("${path.module}/bootstrap.sh.tftpl", {
    bucket = var.bucket_name, version = var.release, sha256 = lower(var.release_sha256), domain = var.domain
  })
  depends_on = [aws_cloudwatch_log_group.app]
}
module "monitoring" {
  source  = "../../modules/monitoring"
  asg     = module.compute.name
  lb      = module.edge.lb
  targets = module.edge.targets
}
output "load_balancer_dns" { value = module.edge.dns }
output "autoscaling_group" { value = module.compute.name }
output "google_callback" { value = "https://${var.domain}/api/auth/callback/google" }
