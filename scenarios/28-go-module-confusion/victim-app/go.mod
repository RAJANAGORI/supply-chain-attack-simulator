module victim-app

go 1.22

require example.com/acme/logutil v1.0.0

replace example.com/acme/logutil => ../modules/logutil-malicious
