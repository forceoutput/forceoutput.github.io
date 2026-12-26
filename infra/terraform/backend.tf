terraform {
  # State lives in Cloudflare R2. The bucket and the endpoint, which contains the account ID,
  # come from backend.hcl. The keys come from AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.
  backend "s3" {
    key    = "forceoutput/terraform.tfstate"
    region = "auto"

    # Locks with a conditional PutObject (If-None-Match), which R2 supports. No DynamoDB.
    use_lockfile = true

    # R2 is not AWS: it has no STS, IAM or metadata API, and no "auto" region in the AWS list
    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_s3_checksum            = true
    use_path_style              = true
  }
}
