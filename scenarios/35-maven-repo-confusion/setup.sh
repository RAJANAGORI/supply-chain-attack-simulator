#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
# Scenario 35: Maven and Gradle repository confusion
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
# shellcheck disable=SC1091
source "${SCENARIO_DIR}/../_shared/enable-testbench.sh"

set -euo pipefail

echo "================================================"
echo "Scenario 35: Maven and Gradle repository confusion"
echo "================================================"
echo ""

command -v node >/dev/null 2>&1 || { echo "Node.js is required."; exit 1; }

mkdir -p infrastructure detection-tools victim-app
echo '{"captures":[]}' > infrastructure/captured-data.json
rm -f victim-app/repo-policy.json

bash "${SCENARIO_DIR}/../_shared/plant-lookalike-secrets.sh" 35 || true

mkdir -p victim-app local-m2
cat > victim-app/pom.xml <<'EOF'
<project>
  <repositories>
    <repository>
      <id>lab-mirror</id>
      <url>http://127.0.0.1:3035/maven</url>
    </repository>
  </repositories>
  <dependencies>
    <dependency>
      <groupId>com.acme</groupId>
      <artifactId>logger</artifactId>
      <version>1.0.0</version>
    </dependency>
  </dependencies>
</project>
EOF
echo "clean logger" > local-m2/logger.txt
cat > victim-app/build.gradle <<'EOF'
repositories {
  maven { url 'http://127.0.0.1:3035/gradle' }
}
dependencies {
  implementation 'com.acme:logger:1.0.0'
}
EOF

echo "Setup complete."
echo "1. node infrastructure/mock-server.js"
echo "2. cd victim-app && npm start"
echo "3. curl -s http://127.0.0.1:3035/captured-data"
