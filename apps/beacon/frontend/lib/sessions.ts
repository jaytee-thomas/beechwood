import { supabase } from './supabase';
import { EmergencySession } from '@/types';

export async function getEmergencySessions(): Promise<EmergencySession[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('emergency_sessions')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) throw error;

  return data.map(session => ({
    id: session.id,
    status: session.status,
    triggeredAt: new Date(session.created_at),
    location: session.latitude && session.longitude ? {
      latitude: session.latitude,
      longitude: session.longitude,
      accuracy: session.location_accuracy,
      timestamp: new Date(session.created_at),
    } : undefined,
    contactsAlerted: [],
    alertsSent: [],
    resolvedAt: session.resolved_at ? new Date(session.resolved_at) : undefined,
    notes: session.notes,
  }));
}

