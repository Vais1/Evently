mock_provider "aws" {}
run "storage" {
  command = plan
  variables {
    account_id  = "000000000000"
    bucket_name = "evently-test-only"
  }
  assert {
    condition     = output.table_name == "EventlyData"
    error_message = "Preserve the documented table."
  }
}
