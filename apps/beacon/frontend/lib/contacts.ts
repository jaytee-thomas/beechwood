import { supabase } from './supabase';
import { EmergencyContact } from '@/types';

export async function getContacts(): Promise<EmergencyContact[]> {
  const { data, error } = await supabase
    .from('emergency_contacts')
    .select('*')
    .order('priority_order', { ascending: true });

  if (error) throw error;
  
  return data.map(contact => ({
    id: contact.id,
    name: contact.name,
    phone: contact.phone,
    relationship: contact.relationship,
    isPrimary: contact.is_primary,
  }));
}

export async function addContact(contact: {
  name: string;
  phone: string;
  relationship?: string;
  isPrimary?: boolean;
}): Promise<EmergencyContact> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  // Get current contact count to set priority
  const { count } = await supabase
    .from('emergency_contacts')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id);

  if (count !== null && count >= 3) {
    throw new Error('Maximum 3 contacts allowed');
  }

  const { data, error } = await supabase
    .from('emergency_contacts')
    .insert({
      user_id: user.id,
      name: contact.name,
      phone: contact.phone,
      relationship: contact.relationship,
      is_primary: contact.isPrimary || false,
      priority_order: (count || 0) + 1,
    })
    .select()
    .single();

  if (error) throw error;

  return {
    id: data.id,
    name: data.name,
    phone: data.phone,
    relationship: data.relationship,
    isPrimary: data.is_primary,
  };
}

export async function updateContact(
  id: string,
  updates: Partial<{
    name: string;
    phone: string;
    relationship: string;
    isPrimary: boolean;
  }>
): Promise<void> {
  const dbUpdates: any = {};
  if (updates.name) dbUpdates.name = updates.name;
  if (updates.phone) dbUpdates.phone = updates.phone;
  if (updates.relationship !== undefined) dbUpdates.relationship = updates.relationship;
  if (updates.isPrimary !== undefined) dbUpdates.is_primary = updates.isPrimary;

  const { error } = await supabase
    .from('emergency_contacts')
    .update(dbUpdates)
    .eq('id', id);

  if (error) throw error;
}

export async function deleteContact(id: string): Promise<void> {
  const { error } = await supabase
    .from('emergency_contacts')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

