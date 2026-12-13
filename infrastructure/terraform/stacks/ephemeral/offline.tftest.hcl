mock_provider "aws" {
  mock_data "aws_iam_instance_profile" {
    defaults = { role_name = "LabRole" }
  }
}
variables {
  account_id           = "000000000000"
  domain               = "events.example.org"
  certificate_arn      = "arn:aws:acm:us-east-1:000000000000:certificate/12345678-1234-1234-1234-123456789abc"
  release              = "offline"
  release_sha256       = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
  bucket_name          = "evently-test-only"
  zones                = ["us-east-1a", "us-east-1b"]
  ami_id               = "ami-0123456789abcdef0"
  lab_profile_approved = true
}
run "baseline" {
  command = plan
  assert {
    condition     = length(module.network.subnets) == 2 && length(module.edge.target_arns) == 2 && output.google_callback == "https://events.example.org/api/auth/callback/google"
    error_message = "Two AZs, two targets and the Google callback are required."
  }
}
run "block_unreviewed_profile" {
  command = plan
  variables { lab_profile_approved = false }
  expect_failures = [data.aws_iam_instance_profile.lab]
}
run "block_single_zone" {
  command = plan
  variables { zones = ["us-east-1a", "us-east-1a"] }
  expect_failures = [var.zones]
}

run "reject_invalid_domain" {
  command = plan
  variables { domain = "foo..example.org" }
  expect_failures = [var.domain]
}
run "reject_foreign_certificate" {
  command = plan
  variables { certificate_arn = "arn:aws:acm:us-east-1:111111111111:certificate/12345678-1234-1234-1234-123456789abc" }
  expect_failures = [var.certificate_arn]
}
run "reject_unverified_release" {
  command = plan
  variables { release_sha256 = "unreviewed" }
  expect_failures = [var.release_sha256]
}
run "reject_wrong_role" {
  command = plan
  override_data {
    target = data.aws_iam_instance_profile.lab
    values = { role_name = "UnexpectedRole" }
  }
  expect_failures = [data.aws_iam_instance_profile.lab]
}
