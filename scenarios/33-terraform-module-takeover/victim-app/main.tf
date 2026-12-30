terraform {
  required_providers {
    acme = {
      source = "../providers/acme-clean"
    }
  }
}

provider "acme" {}

module "vpc" {
  source = "../modules/vpc-clean"
}
