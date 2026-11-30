CREATE TABLE users (
 id uuid PRIMARY KEY, name varchar(100) NOT NULL, email varchar(254) UNIQUE NOT NULL,
 password_hash text NOT NULL, phone varchar(20) NOT NULL DEFAULT '',
 role text NOT NULL CHECK(role IN ('comprador','productor','admin')),
 status text NOT NULL DEFAULT 'activo' CHECK(status IN ('activo','suspendido')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE TABLE media (path text PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE listings (
 id uuid PRIMARY KEY, slug text UNIQUE NOT NULL, owner_id uuid NOT NULL REFERENCES users(id),
 title varchar(120) NOT NULL, category text NOT NULL CHECK(category IN ('cafe','semillas','terrenos','servicios','equipos','insumos')),
 location varchar(150) NOT NULL, price numeric(14,2) NOT NULL CHECK(price>0), unit varchar(60) NOT NULL,
 image text NOT NULL, images jsonb NOT NULL, description text NOT NULL, tags jsonb NOT NULL, specs jsonb NOT NULL,
 phone varchar(20) NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'pendiente' CHECK(status IN ('pendiente','activo','pausado','cerrado','rechazado')),
 rejection_reason text, approved_at timestamptz, is_demo boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX listings_owner_idx ON listings(owner_id);
CREATE INDEX listings_catalog_idx ON listings(status,category,created_at DESC);
CREATE TABLE requests (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id), title varchar(120) NOT NULL,
 location varchar(150) NOT NULL, quantity varchar(150) NOT NULL, budget varchar(150) NOT NULL, description text NOT NULL,
 status text NOT NULL DEFAULT 'activo' CHECK(status IN ('activo','cerrado')), is_demo boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX requests_owner_idx ON requests(owner_id);
CREATE TABLE favorites (user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,listing_id));
CREATE TABLE inquiries (
 id uuid PRIMARY KEY, sender_id uuid NOT NULL REFERENCES users(id), recipient_id uuid NOT NULL REFERENCES users(id),
 listing_id uuid REFERENCES listings(id), request_id uuid REFERENCES requests(id), message text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), CHECK(num_nonnulls(listing_id,request_id)=1), CHECK(sender_id<>recipient_id)
);
CREATE INDEX inquiries_recipient_idx ON inquiries(recipient_id);
CREATE INDEX inquiries_sender_idx ON inquiries(sender_id);
CREATE TABLE replies (id uuid PRIMARY KEY, inquiry_id uuid NOT NULL REFERENCES inquiries(id), author_id uuid NOT NULL REFERENCES users(id), message text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE audit (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id uuid REFERENCES users(id), action text NOT NULL, entity_id text NOT NULL, reason text, created_at timestamptz NOT NULL DEFAULT now());
