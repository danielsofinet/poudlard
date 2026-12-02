CREATE TABLE IF NOT EXISTS kv (
  coll TEXT    NOT NULL,
  id   TEXT    NOT NULL,
  data TEXT    NOT NULL,
  at   INTEGER NOT NULL,
  PRIMARY KEY (coll, id)
);
