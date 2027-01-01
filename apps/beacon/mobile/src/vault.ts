// Keeps connected accounts in the phone's locked storage (Keychain on iPhone, Keystore on Android).
import * as SecureStore from 'expo-secure-store';
import { SERVICES, type Connection } from './connect';

const LIST = 'beacon.connections';
const key = (id: string) => `beacon.connection.${id}`;
// Readable while the phone is locked, so an alert can still go out.
const options = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

const ids = async (): Promise<string[]> => JSON.parse((await SecureStore.getItemAsync(LIST, options)) ?? '[]');

export async function loadConnections(): Promise<Connection[]> {
  try {
    const all = await Promise.all((await ids()).map(async (id) => {
      const saved = await SecureStore.getItemAsync(key(id), options).catch(() => null);
      return saved ? (JSON.parse(saved) as Connection) : null;
    }));
    return all.filter((c): c is Connection => !!c && SERVICES.some((s) => s.kind === c.kind));
  } catch {
    return [];
  }
}

// Each one is saved on its own, because the locked storage only takes small pieces.
export async function addConnection(c: Connection): Promise<void> {
  await SecureStore.setItemAsync(key(c.id), JSON.stringify(c), options);
  await SecureStore.setItemAsync(LIST, JSON.stringify([...(await ids()), c.id]), options);
}

export async function removeConnection(id: string): Promise<void> {
  await SecureStore.setItemAsync(LIST, JSON.stringify((await ids()).filter((x) => x !== id)), options);
  await SecureStore.deleteItemAsync(key(id), options);
}
