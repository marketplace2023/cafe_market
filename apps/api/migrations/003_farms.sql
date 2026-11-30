CREATE TABLE farms (
 id uuid PRIMARY KEY,
 owner_id uuid NOT NULL REFERENCES users(id),
 name text NOT NULL,
 location text NOT NULL,
 area numeric(12,3) NOT NULL CHECK(area>0),
 altitude integer CHECK(altitude BETWEEN 0 AND 6000),
 description text NOT NULL,
 access text NOT NULL,
 water text NOT NULL,
 private_address text NOT NULL,
 documents jsonb NOT NULL DEFAULT '[]',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX farms_owner_idx ON farms(owner_id);
CREATE INDEX listings_catalog_page_idx ON listings(status,category,created_at DESC,id);
CREATE INDEX outbox_delivery_idx ON mail_outbox(status,next_attempt_at);
ALTER TABLE deals ADD CONSTRAINT deal_period_required CHECK (kind NOT IN ('servicio','alquiler','visita') OR (starts_at IS NOT NULL AND ends_at IS NOT NULL));
