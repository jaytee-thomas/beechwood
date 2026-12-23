import { supabase } from './supabase';
import { EmergencySession, EmergencyContact, Location } from '@/types';

export async function createEmergencySession(
  contacts: EmergencyContact[],
  location: Location | null
): Promise<EmergencySession> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { data: session, error: sessionError } = await supabase
    .from('emergency_sessions')
    .insert({
      user_id: user.id,
      status: 'active',
      latitude: location?.latitude,
      longitude: location?.longitude,
      location_accuracy: location?.accuracy,
    })
    .select()
    .single();

  if (sessionError) throw sessionError;

  const alerts = await Promise.all(
    contacts.map(async (contact) => {
      const message = createEmergencyMessage(contact.name, location);

      const { data: alert, error: alertError } = await supabase
        .from('emergency_alerts')
        .insert({
          session_id: session.id,
          contact_id: contact.id,
          type: 'sms',
          status: 'pending',
          message: message,
        })
        .select()
        .single();

      if (alertError) throw alertError;

      console.log(`[SIMULATED] SMS to ${contact.phone}:`, message);

      await supabase
        .from('emergency_alerts')
        .update({ status: 'sent', sent_at: new Date().toISOString() })
        .eq('id', alert.id);

      // Shape matches EmergencyAlert in types/index.ts (sessionId + message),
      // not the shorter object from the draft — otherwise this file wouldn't compile.
      return {
        id: alert.id,
        sessionId: session.id,
        contactId: contact.id,
        type: 'sms' as const,
        status: 'sent' as const,
        sentAt: new Date(),
        message,
      };
    })
  );

  return {
    id: session.id,
    status: 'active',
    triggeredAt: new Date(session.created_at),
    location: location || undefined,
    contactsAlerted: contacts,
    alertsSent: alerts,
  };
}

// New: finds a session the DB already thinks is active, so a page refresh
// (or coming back later) doesn't silently disagree with reality. Without
// this, activeSession only ever lived in React state — reload the page
// mid-emergency and the button looked "fixed" while the database still had
// status: 'active' with no way to close it out except editing the table.
export async function getActiveSession(): Promise<EmergencySession | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('emergency_sessions')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    id: data.id,
    status: data.status,
    triggeredAt: new Date(data.created_at),
    location:
      data.latitude != null && data.longitude != null
        ? {
            latitude: data.latitude,
            longitude: data.longitude,
            accuracy: data.location_accuracy,
            timestamp: new Date(data.created_at),
          }
        : undefined,
    contactsAlerted: [],
    alertsSent: [],
  };
}

export async function resolveSession(sessionId: string, notes?: string): Promise<void> {
  const { error } = await supabase
    .from('emergency_sessions')
    .update({
      status: 'resolved',
      resolved_at: new Date().toISOString(),
      notes: notes,
    })
    .eq('id', sessionId);

  if (error) throw error;
}

export async function cancelSession(sessionId: string): Promise<void> {
  const { error } = await supabase
    .from('emergency_sessions')
    .update({
      status: 'cancelled',
      resolved_at: new Date().toISOString(),
    })
    .eq('id', sessionId);

  if (error) throw error;
}

function createEmergencyMessage(contactName: string, location: Location | null): string {
  let message = `🚨 EMERGENCY ALERT from BEACON\n\n`;
  message += `${contactName}, I need help!\n\n`;

  if (location) {
    const mapsUrl = `https://maps.google.com/?q=${location.latitude},${location.longitude}`;
    message += `📍 My location:\n${mapsUrl}\n\n`;
    message += `Coordinates: ${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}\n`;
    message += `Accuracy: ${Math.round(location.accuracy || 0)}m\n\n`;
  } else {
    message += `⚠️ Location unavailable\n\n`;
  }

  message += `Time: ${new Date().toLocaleString()}\n\n`;
  message += `This is an automated emergency alert. Please respond immediately.`;

  return message;
}
