variable "bucket_name" {
  type        = string
  description = "Globally unique DNS-compatible name without periods for the private Evently bucket."
  validation {
    condition     = can(regex("^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$", var.bucket_name))
    error_message = "Use 3–63 lowercase letters, numbers and internal hyphens."
  }
}
module "data" {
  source      = "../../modules/data"
  bucket_name = var.bucket_name
}
output "bucket_name" { value = module.data.bucket_name }
output "table_name" { value = module.data.table_name }
