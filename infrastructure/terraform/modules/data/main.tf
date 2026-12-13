variable "bucket_name" { type = string }
resource "aws_dynamodb_table" "events" {
  name         = "EventlyData"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "pk"
  range_key    = "sk"
  dynamic "attribute" {
    for_each = toset(["pk", "sk", "gsi1pk", "gsi1sk", "gsi2pk", "gsi2sk"])
    content {
      name = attribute.value
      type = "S"
    }
  }
  dynamic "global_secondary_index" {
    for_each = toset(["GSI1", "GSI2"])
    content {
      name = global_secondary_index.value
      key_schema {
        attribute_name = "${lower(global_secondary_index.value)}pk"
        key_type       = "HASH"
      }
      key_schema {
        attribute_name = "${lower(global_secondary_index.value)}sk"
        key_type       = "RANGE"
      }
      projection_type = "ALL"
    }
  }
  deletion_protection_enabled = true
  lifecycle { prevent_destroy = true }
}
# The Learner Lab service control policy denies s3:GetBucketObjectLockConfiguration, which the
# provider calls whenever it manages a bucket. The bucket is created once with
# `aws s3api create-bucket` (see docs/infrastructure/terraform.md); Terraform owns its settings.
data "aws_s3_bucket" "events" {
  bucket = var.bucket_name
}
resource "aws_s3_bucket_public_access_block" "private" {
  bucket                  = data.aws_s3_bucket.events.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
resource "aws_s3_bucket_ownership_controls" "private" {
  bucket = data.aws_s3_bucket.events.id
  rule { object_ownership = "BucketOwnerEnforced" }
}
resource "aws_s3_bucket_server_side_encryption_configuration" "private" {
  bucket = data.aws_s3_bucket.events.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
  }
}
resource "aws_s3_bucket_policy" "tls" {
  depends_on = [aws_s3_bucket_public_access_block.private]
  bucket     = data.aws_s3_bucket.events.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "DenyInsecureTransport"
      Effect    = "Deny"
      Principal = "*"
      Action    = "s3:*"
      Resource  = [data.aws_s3_bucket.events.arn, "${data.aws_s3_bucket.events.arn}/*"]
      Condition = { Bool = { "aws:SecureTransport" = "false" } }
    }]
  })
}
resource "aws_s3_bucket_lifecycle_configuration" "temporary" {
  bucket = data.aws_s3_bucket.events.id
  dynamic "rule" {
    for_each = toset(["exports", "backups"])
    content {
      id     = "expire-${rule.value}"
      status = "Enabled"
      filter { prefix = "${rule.value}/" }
      expiration { days = 30 }
    }
  }
}
output "bucket_name" { value = data.aws_s3_bucket.events.id }
output "table_name" { value = aws_dynamodb_table.events.name }
