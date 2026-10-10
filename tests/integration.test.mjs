// Сквозной (интеграционный) тест всего бэкенда: Account + Auth + Transaction,
// а также PostgreSQL, Redis и Kafka, через которые они взаимодействуют.
// Запуск: node --test "tests/*.test.mjs"  (стек должен быть поднят docker compose up)
import { test } from 'node:test';
import assert from 'node:assert/strict';

const ACCOUNT = process.env.ACCOUNT_URL ?? 'http://localhost:9000/api/account';
const AUTH = process.env.AUTH_URL ?? 'http://localhost:9001/api/auth';
const TRANSACTION = process.env.TRANSACTION_URL ?? 'http://localhost:9002/api/transaction';

const run = Date.now().toString().slice(-8); // phone в БД — varchar(10)

async function http(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  assert.ok(res.ok, `${method} ${url} -> ${res.status} ${text}`);
  return text ? JSON.parse(text) : undefined;
}

// Сага идёт асинхронно через Kafka, поэтому ждём нужное состояние.
async function waitFor(what, fn, timeoutMs = 30000) {
  const end = Date.now() + timeoutMs;
  let last;
  while (Date.now() < end) {
    last = await fn();
    if (last) return last;
    await new Promise((r) => setTimeout(r, 500));
  }
  assert.fail(`timeout: ${what}`);
}

const balanceOf = async (userId) => (await http('GET', `${ACCOUNT}/user/${userId}`)).balance;

const transactionsOf = async (userId) =>
  (await http('GET', `${TRANSACTION}?userIds=${userId}`)).items;

async function createUser(name, phone) {
  const login = `${name}${run}`;
  await http('POST', `${ACCOUNT}/user`, {
    login,
    password: 'Passw0rd!',
    phone,
    firstName: name,
    lastName: 'Test',
    middleName: 'CI',
    email: `${login}@example.com`,
  });
  return login;
}

const ctx = {};

test('Account: регистрация двух пользователей', async () => {
  ctx.alice = await createUser('alice', `9${run}1`);
  ctx.bob = await createUser('bob', `9${run}2`);
});

test('Auth -> Account + Redis: вход выдаёт access и refresh JWT', async () => {
  const tokens = await http('POST', `${AUTH}/login`, { login: ctx.alice, password: 'Passw0rd!' });
  assert.ok(tokens.access && tokens.refresh);
  const payload = JSON.parse(Buffer.from(tokens.access.split('.')[1], 'base64url'));
  assert.equal(payload.login, ctx.alice);
  ctx.aliceId = payload.userId;
  ctx.refresh = tokens.refresh;

  const bob = await http('POST', `${AUTH}/login`, { login: ctx.bob, password: 'Passw0rd!' });
  ctx.bobId = JSON.parse(Buffer.from(bob.access.split('.')[1], 'base64url')).userId;
});

test('Auth: неверный пароль отклоняется', async () => {
  const res = await fetch(`${AUTH}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login: ctx.alice, password: 'wrong' }),
  });
  assert.equal(res.status, 401);
});

test('Auth: обновление токенов по refresh', async () => {
  const tokens = await http('POST', `${AUTH}/refresh/token`, { refresh: ctx.refresh });
  assert.ok(tokens.access && tokens.refresh);
});

test('Transaction -> Kafka -> Account: пополнение меняет баланс', async () => {
  await http('POST', TRANSACTION, {
    userId: ctx.aliceId,
    amount: '1000',
    transactionType: 'DEPOSIT',
  });
  await waitFor('баланс alice = 1000', async () => (await balanceOf(ctx.aliceId)) === '1000');
  await waitFor('транзакция COMPLETED', async () =>
    (await transactionsOf(ctx.aliceId)).some((t) => t.status === 'COMPLETED'),
  );
});

test('Сага перевода: списание у alice и зачисление bob', async () => {
  await http('POST', TRANSACTION, {
    userId: ctx.aliceId,
    amount: '300',
    transactionType: 'TRANSFER',
    recipient: ctx.bobId,
  });
  await waitFor('баланс alice = 700', async () => (await balanceOf(ctx.aliceId)) === '700');
  await waitFor('баланс bob = 300', async () => (await balanceOf(ctx.bobId)) === '300');
});

test('Компенсация: списание больше баланса -> FAILED, баланс не меняется', async () => {
  await http('POST', TRANSACTION, {
    userId: ctx.bobId,
    amount: '5000',
    transactionType: 'WITHDRAWL',
  });
  await waitFor('транзакция FAILED', async () =>
    (await transactionsOf(ctx.bobId)).some((t) => t.status === 'FAILED'),
  );
  assert.equal(await balanceOf(ctx.bobId), '300');
});
