# oni-infra

Запуск и конвейер интеграции всего бэкенда ONI (сервисы `account`, `auth`, `transaction`
+ PostgreSQL, Redis, Kafka). Репозитории сервисов должны лежать рядом:

```
oni/
  account/  auth/  transaction/  infra/
```

## Как запустить на другом компьютере

Нужны git, Docker Desktop (запущен) и Node.js 22+. Логины не нужны — репозитории публичные.

```
mkdir oni
cd oni
git clone https://github.com/quilu01/account
git clone https://github.com/quilu01/auth
git clone https://github.com/quilu01/transaction
git clone https://github.com/quilu01/infra
cd infra
docker compose up -d --build --wait
node --test "tests/*.test.mjs"
```

Swagger: http://localhost:9000/api/account/docs, http://localhost:9001/api/auth/docs,
http://localhost:9002/api/transaction/docs. Kafka UI: http://localhost:8080.
Остановить: `docker compose down -v`.

Kubernetes (кластер Docker Desktop): `kubectl create namespace oni` и
`kubectl apply -n oni -f k8s/manifests` — образы берутся из Docker Hub (`quilu/oni-*`).

| Команда | Что делает |
|---|---|
| `docker compose up -d --build --wait` | собрать образы и поднять весь бэкенд |
| `node --test "tests/*.test.mjs"` | интеграционные тесты через API всех сервисов |
| `bash scripts/pipeline.sh` | весь конвейер локально: unit → compose → интеграция → down |
| `KEEP_UP=1 bash scripts/pipeline.sh` | то же, но стек остаётся запущенным |

Порты: account 9000, auth 9001, transaction 9002, PostgreSQL 5433, Redis 6379,
Kafka 29092, Kafka UI 8080, Redis Commander 8081.

В GitHub тот же конвейер описан в `.github/workflows/integration.yaml`.
