-- Proof-of-consent ledger for marketing email + SMS (TCPA/CTIA record-keeping).
-- One row per channel per grant. Email grants from the newsletter / signup page
-- start unconfirmed (double opt-in) and carry a single-use confirm token.
-- Zoho CRM (Email_Mkt_Consent / SMS_Mkt_Consent …) is the system of record for
-- sending; this table is the durable audit trail (keep ≥5 years after last send).
CREATE TABLE IF NOT EXISTS marketing_consents (
  id             BIGSERIAL    PRIMARY KEY,
  channel        TEXT         NOT NULL CHECK (channel IN ('email', 'sms')),
  email          TEXT         NOT NULL,
  phone          TEXT,                         -- E.164 (+1…) for sms rows
  name           TEXT,
  consent_text   TEXT         NOT NULL,        -- exact wording shown
  consent_version TEXT        NOT NULL,
  source         TEXT         NOT NULL,        -- form id: inquiry_drawer | footer_newsletter | signup_page | backfill
  page_url       TEXT,
  ip             TEXT,
  user_agent     TEXT,
  attribution    JSONB,
  double_opt_in  BOOLEAN      NOT NULL DEFAULT FALSE,
  confirm_token  TEXT         UNIQUE,
  confirmed_at   TIMESTAMPTZ,                  -- NULL until confirmed when double_opt_in
  crm_status     TEXT,
  campaigns_status TEXT,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS marketing_consents_email_idx ON marketing_consents (lower(email));
