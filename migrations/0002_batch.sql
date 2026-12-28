CREATE TABLE batch_sessions (token_hash TEXT PRIMARY KEY, account TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE batch_entitlements (account TEXT PRIMARY KEY, plan TEXT NOT NULL CHECK(plan IN ('catalog','studio')), expires INTEGER NOT NULL);
CREATE TABLE batch_jobs (
 account TEXT NOT NULL, id TEXT NOT NULL, month TEXT NOT NULL, count INTEGER NOT NULL CHECK(count BETWEEN 1 AND 25),
 state TEXT NOT NULL CHECK(state IN ('reserved','completed','released')), expires INTEGER NOT NULL,
 PRIMARY KEY(account,id)
);
CREATE INDEX batch_usage ON batch_jobs(account,month,state,expires);
