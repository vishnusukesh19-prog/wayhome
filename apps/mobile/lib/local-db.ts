import * as SQLite from 'expo-sqlite';

const DATABASE_NAME = 'wayhome.db';
const SCHEMA_VERSION = 1;
let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

export type ContactStatus = 'pending' | 'accepted' | 'declined';
export type ContactTier = 'trips_and_sos' | 'sos_only';
export type LocalContact = {
  id: string;
  server_id: string | null;
  name: string;
  phone: string;
  status: ContactStatus;
  tier: ContactTier;
  sync_state: 'local' | 'synced' | 'pending_delete';
  created_at: string;
  updated_at: string;
};
export type LocalProfile = {
  user_id: string | null;
  name: string;
  phone: string | null;
  pin_hash: string | null;
  sync_state: 'local' | 'synced';
  updated_at: string;
};
export type LastKnownFix = { lat: number; lng: number; accuracy: number | null; recorded_at: string };
export type OutboxState = 'queued' | 'sending' | 'sent' | 'delivered' | 'failed';
export type OutboxMessage = {
  id: string;
  alert_id: string | null;
  contact_id: string | null;
  recipient: string;
  kind: string;
  body: string;
  state: OutboxState;
  attempts: number;
  next_attempt_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};

const schema = [
  'CREATE TABLE IF NOT EXISTS local_profile (singleton INTEGER PRIMARY KEY NOT NULL DEFAULT 1 CHECK (singleton = 1), user_id TEXT, name TEXT NOT NULL DEFAULT \'\', phone TEXT, pin_hash TEXT, sync_state TEXT NOT NULL DEFAULT \'local\' CHECK (sync_state IN (\'local\', \'synced\')), updated_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS contacts (id TEXT PRIMARY KEY NOT NULL, server_id TEXT UNIQUE, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, status TEXT NOT NULL CHECK (status IN (\'pending\', \'accepted\', \'declined\')), tier TEXT NOT NULL CHECK (tier IN (\'trips_and_sos\', \'sos_only\')), sync_state TEXT NOT NULL DEFAULT \'local\' CHECK (sync_state IN (\'local\', \'synced\', \'pending_delete\')), created_at TEXT NOT NULL, updated_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS local_settings (key TEXT PRIMARY KEY NOT NULL, value_json TEXT NOT NULL, updated_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS last_known_fix (singleton INTEGER PRIMARY KEY NOT NULL DEFAULT 1 CHECK (singleton = 1), lat REAL NOT NULL CHECK (lat BETWEEN -90 AND 90), lng REAL NOT NULL CHECK (lng BETWEEN -180 AND 180), accuracy REAL CHECK (accuracy IS NULL OR accuracy >= 0), recorded_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS sms_outbox (id TEXT PRIMARY KEY NOT NULL, alert_id TEXT, contact_id TEXT, recipient TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, state TEXT NOT NULL DEFAULT \'queued\' CHECK (state IN (\'queued\', \'sending\', \'sent\', \'delivered\', \'failed\')), attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0), next_attempt_at TEXT, last_error TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS sms_outbox_due_idx ON sms_outbox(state, next_attempt_at, created_at)',
  'CREATE INDEX IF NOT EXISTS contacts_sync_idx ON contacts(sync_state, updated_at)',
].join(';');

export async function openLocalDatabase() {
  if (!databasePromise) {
    databasePromise = (async () => {
      const database = await SQLite.openDatabaseAsync(DATABASE_NAME);
      await database.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
      const version = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      if ((version?.user_version ?? 0) < SCHEMA_VERSION) {
        await database.withTransactionAsync(async () => {
          await database.execAsync(schema);
          await database.execAsync('PRAGMA user_version = 1');
        });
      }
      return database;
    })().catch((error: unknown) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

function id() {
  return 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 14);
}
function timestamp() { return new Date().toISOString(); }

export async function getLocalProfile() {
  const database = await openLocalDatabase();
  return database.getFirstAsync<LocalProfile>('SELECT user_id, name, phone, pin_hash, sync_state, updated_at FROM local_profile WHERE singleton = 1');
}

export async function saveLocalProfile(profile: Pick<LocalProfile, 'user_id' | 'name' | 'phone' | 'pin_hash'>, syncState: LocalProfile['sync_state'] = 'local') {
  const database = await openLocalDatabase();
  await database.runAsync(
    'INSERT INTO local_profile(singleton, user_id, name, phone, pin_hash, sync_state, updated_at) VALUES(1, ?, ?, ?, ?, ?, ?) ON CONFLICT(singleton) DO UPDATE SET user_id=excluded.user_id, name=excluded.name, phone=excluded.phone, pin_hash=excluded.pin_hash, sync_state=excluded.sync_state, updated_at=excluded.updated_at',
    profile.user_id, profile.name, profile.phone, profile.pin_hash, syncState, timestamp(),
  );
}

export async function saveLocalContact(contact: Pick<LocalContact, 'id' | 'server_id' | 'name' | 'phone' | 'status' | 'tier'>, syncState: LocalContact['sync_state'] = 'local') {
  const database = await openLocalDatabase();
  const now = timestamp();
  await database.runAsync(
    'INSERT INTO contacts(id, server_id, name, phone, status, tier, sync_state, created_at, updated_at) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET server_id=excluded.server_id, name=excluded.name, phone=excluded.phone, status=excluded.status, tier=excluded.tier, sync_state=excluded.sync_state, updated_at=excluded.updated_at',
    contact.id, contact.server_id, contact.name, contact.phone, contact.status, contact.tier, syncState, now, now,
  );
}

export async function replaceCachedContacts(contacts: Pick<LocalContact, 'id' | 'server_id' | 'name' | 'phone' | 'status' | 'tier'>[]) {
  const database = await openLocalDatabase();
  await database.withTransactionAsync(async () => {
    for (const contact of contacts) await saveLocalContact(contact, 'synced');
    if (contacts.length === 0) await database.runAsync('DELETE FROM contacts WHERE sync_state = ?', 'synced');
    else {
      const ids = contacts.map((contact) => contact.id);
      const placeholders = ids.map(() => '?').join(', ');
      await database.runAsync('DELETE FROM contacts WHERE sync_state = ? AND id NOT IN (' + placeholders + ')', 'synced', ...ids);
    }
  });
}

export async function listLocalContacts() {
  const database = await openLocalDatabase();
  return database.getAllAsync<LocalContact>('SELECT id, server_id, name, phone, status, tier, sync_state, created_at, updated_at FROM contacts WHERE sync_state != ? ORDER BY name COLLATE NOCASE', 'pending_delete');
}

export async function deleteLocalContact(id: string) {
  const database = await openLocalDatabase();
  await database.runAsync('DELETE FROM contacts WHERE id = ?', id);
}

export async function saveLocalSetting<T>(key: string, value: T) {
  const database = await openLocalDatabase();
  await database.runAsync(
    'INSERT INTO local_settings(key, value_json, updated_at) VALUES(?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at',
    key, JSON.stringify(value), timestamp(),
  );
}

export async function getLocalSetting<T>(key: string, fallback: T): Promise<T> {
  const database = await openLocalDatabase();
  const row = await database.getFirstAsync<{ value_json: string }>('SELECT value_json FROM local_settings WHERE key = ?', key);
  if (!row) return fallback;
  try { return JSON.parse(row.value_json) as T; } catch { return fallback; }
}

export async function enqueueSms(input: Pick<OutboxMessage, 'alert_id' | 'contact_id' | 'recipient' | 'kind' | 'body'>) {
  const database = await openLocalDatabase();
  const now = timestamp();
  const messageId = id();
  await database.runAsync(
    'INSERT INTO sms_outbox(id, alert_id, contact_id, recipient, kind, body, state, attempts, next_attempt_at, created_at, updated_at) VALUES(?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)',
    messageId, input.alert_id, input.contact_id, input.recipient, input.kind, input.body, 'queued', now, now, now,
  );
  return messageId;
}

export async function listDueSms(now = timestamp()) {
  const database = await openLocalDatabase();
  return database.getAllAsync<OutboxMessage>(
    'SELECT id, alert_id, contact_id, recipient, kind, body, state, attempts, next_attempt_at, last_error, created_at, updated_at FROM sms_outbox WHERE state IN (?, ?) AND (next_attempt_at IS NULL OR next_attempt_at <= ?) ORDER BY created_at',
    'queued', 'failed', now,
  );
}

export async function setSmsState(messageId: string, state: OutboxState, options: { attempts?: number; next_attempt_at?: string | null; last_error?: string | null } = {}) {
  const database = await openLocalDatabase();
  await database.runAsync(
    'UPDATE sms_outbox SET state = ?, attempts = COALESCE(?, attempts), next_attempt_at = ?, last_error = ?, updated_at = ? WHERE id = ?',
    state, options.attempts ?? null, options.next_attempt_at ?? null, options.last_error ?? null, timestamp(), messageId,
  );
}

export async function saveLastKnownFix(fix: Omit<LastKnownFix, 'recorded_at'> & { recorded_at?: string }) {
  const database = await openLocalDatabase();
  await database.runAsync(
    'INSERT INTO last_known_fix(singleton, lat, lng, accuracy, recorded_at) VALUES(1, ?, ?, ?, ?) ON CONFLICT(singleton) DO UPDATE SET lat=excluded.lat, lng=excluded.lng, accuracy=excluded.accuracy, recorded_at=excluded.recorded_at',
    fix.lat, fix.lng, fix.accuracy, fix.recorded_at ?? timestamp(),
  );
}

export async function getLastKnownFix() {
  const database = await openLocalDatabase();
  return database.getFirstAsync<LastKnownFix>('SELECT lat, lng, accuracy, recorded_at FROM last_known_fix WHERE singleton = 1');
}

export async function getLocalReadiness() {
  const database = await openLocalDatabase();
  const [contactRow, outboxRow, fix] = await Promise.all([
    database.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM contacts WHERE sync_state != ?', 'pending_delete'),
    database.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM sms_outbox WHERE state IN (?, ?)', 'queued', 'failed'),
    getLastKnownFix(),
  ]);
  return { contactsCached: contactRow?.count ?? 0, messagesQueued: outboxRow?.count ?? 0, lastFix: fix };
}
