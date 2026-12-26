terraform {
  # use_lockfile in backend.tf needs 1.11 or later
  required_version = ">= 1.11.0, < 2.0.0"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "5.30.0"
    }
  }
}

# Reads the API token from CLOUDFLARE_API_TOKEN
provider "cloudflare" {}
