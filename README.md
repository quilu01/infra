# oni-infra

Запуск и конвейер интеграции всего бэкенда ONI (сервисы `account`, `auth`, `transaction`
+ PostgreSQL, Redis, Kafka). Репозитории сервисов должны лежать рядом:

```
oni/
  account/  auth/  transaction/  infra/
```

| Команда | Что делает |
|---|---|
| `docker compose up -d --build --wait` | собрать образы и поднять весь бэкенд |
| `node --test "tests/*.test.mjs"` | интеграционные тесты через API всех сервисов |
| `bash scripts/pipeline.sh` | весь конвейер локально: unit → compose → интеграция → down |
| `KEEP_UP=1 bash scripts/pipeline.sh` | то же, но стек остаётся запущенным |

Порты: account 9000, auth 9001, transaction 9002, PostgreSQL 5433, Redis 6379,
Kafka 29092, Kafka UI 8080, Redis Commander 8081.

В GitHub тот же конвейер описан в `.github/workflows/integration.yaml`.
