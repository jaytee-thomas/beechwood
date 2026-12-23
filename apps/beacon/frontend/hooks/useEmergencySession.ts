'use client';

import { useState, useCallback } from 'react';
import { EmergencySession, EmergencyContact, Location } from '@/types';
import {
  createEmergencySession as createSession,
  resolveSession as resolveSessionDb,
  cancelSession as cancelSessionDb,
  getActiveSession,
} from '@/lib/emergency';

export function useEmergencySession() {
  const [activeSession, setActiveSession] = useState<EmergencySession | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Called once, after auth resolves — not automatic on mount, since this
  // hook doesn't know whether the user is signed in yet. page.tsx calls it
  // alongside loadContacts().
  const checkActiveSession = useCallback(async () => {
    try {
      const session = await getActiveSession();
      setActiveSession(session);
    } catch (error) {
      console.error('Failed to check for an existing active session:', error);
    }
  }, []);

  const createEmergencySession = useCallback(async (
    contacts: EmergencyContact[],
    location: Location | null
  ): Promise<EmergencySession> => {
    setIsLoading(true);
    try {
      const session = await createSession(contacts, location);
      setActiveSession(session);
      return session;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const resolveSession = useCallback(async (sessionId: string, notes?: string) => {
    await resolveSessionDb(sessionId, notes);
    setActiveSession((prev) => (prev && prev.id === sessionId ? null : prev));
  }, []);

  const cancelSession = useCallback(async (sessionId: string) => {
    await cancelSessionDb(sessionId);
    setActiveSession((prev) => (prev && prev.id === sessionId ? null : prev));
  }, []);

  return {
    activeSession,
    isActive: activeSession?.status === 'active',
    isLoading,
    checkActiveSession,
    createEmergencySession,
    resolveSession,
    cancelSession,
  };
}
