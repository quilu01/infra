#!/usr/bin/env bash
# Локальный запуск того же конвейера, что и .github/workflows/integration.yaml:
#   1) lint + unit-тесты + сборка каждого сервиса;
#   2) сборка образов и подъём всего бэкенда в Docker Compose;
#   3) интеграционные тесты через HTTP API всех трёх сервисов;
#   4) остановка стека.
# Запуск из папки infra: bash scripts/pipeline.sh
set -euo pipefail
cd "$(dirname "$0")/.."

stage() { printf '\n========== %s ==========\n' "$*"; }

for svc in account auth transaction; do
  stage "unit: $svc"
  (cd "../$svc" && npm ci --legacy-peer-deps --no-audit --no-fund && npm run lint && npm test && npm run build)
done

cleanup() {
  if [ "${KEEP_UP:-0}" != "1" ]; then
    stage "down"
    docker compose down -v --remove-orphans
  fi
}
trap cleanup EXIT

stage "integration: docker compose up"
if ! docker compose up -d --build --wait --wait-timeout 300; then
  docker compose ps -a
  docker compose logs --tail=80 account auth transaction account_migration transaction_migration
  exit 1
fi
docker compose ps

stage "integration: tests"
if ! node --test "tests/*.test.mjs"; then
  docker compose logs --tail=80 account auth transaction
  exit 1
fi

stage "PIPELINE PASSED"
