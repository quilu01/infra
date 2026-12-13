-- Отдельная БД на каждый сервис; миграции используют uuid_generate_v4().
CREATE DATABASE "account-db";
CREATE DATABASE "transaction-db";

\connect "account-db"
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

\connect "transaction-db"
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
