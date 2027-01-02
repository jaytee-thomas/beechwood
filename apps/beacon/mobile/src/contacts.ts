// Picks a person from the phone's contacts, so nobody has to type a number. Beacon only sees the one picked.
import * as Contacts from 'expo-contacts/legacy';
import { Platform } from 'react-native';
import { cleanPhone, showPhone } from './alert';

export type Picked = { name: string; phones: { phone: string; label: string }[] };

export async function pickContact(): Promise<Picked | 'blocked' | null> {
  // An iPhone needs no permission for this. Android does.
  if (Platform.OS === 'android' && !(await Contacts.requestPermissionsAsync()).granted) return 'blocked';
  const c = await Contacts.presentContactPickerAsync();
  return c ? tidy(c.name, c.phoneNumbers ?? []) : null;
}

export function tidy(name: string | undefined, numbers: { number?: string; label?: string }[]): Picked {
  const phones: Picked['phones'] = [];
  for (const n of numbers) {
    const phone = cleanPhone(n.number ?? '');
    if (phone && !phones.some((p) => p.phone === phone)) phones.push({ phone, label: `${n.label || 'Phone'}: ${showPhone(phone)}` });
  }
  return { name: (name ?? '').trim().slice(0, 30), phones };
}
