terraform {
  backend "local" {}
  required_version = ">= 1.10.0, < 2.0.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "= 6.75.0"
    }
  }
}
variable "account_id" {
  type        = string
  description = "Reviewed 12-digit Learner Lab account, never inferred from a default profile."
  validation {
    condition     = can(regex("^[0-9]{12}$", var.account_id))
    error_message = "Enter the verified account ID."
  }
}
provider "aws" {
  region              = "us-east-1"
  allowed_account_ids = [var.account_id]
  default_tags { tags = { Project = "Evently", Stack = "persistent" } }
}

