CREATE TABLE auth_rate_limits (
  client_hash TEXT NOT NULL,
  route TEXT NOT NULL,
  bucket TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (client_hash, route, bucket)
);
CREATE INDEX auth_rate_limits_bucket_idx ON auth_rate_limits(bucket);
