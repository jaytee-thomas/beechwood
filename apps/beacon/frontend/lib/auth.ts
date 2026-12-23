import { supabase } from './supabase';

// Safari reports a failed network fetch as TypeError: "Load failed".
// That is not a bad email/password — the request never reached Supabase.
function wrapAuthError(err: unknown): never {
  if (err instanceof TypeError) {
    throw new Error(
      "Can't reach Supabase (network error). Check that the project in .env.local isn't paused or deleted, and that you're online. Details: " +
        err.message
    );
  }
  throw err;
}

export async function signUp(email: string, password: string) {
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) throw error;
    return data;
  } catch (err) {
    wrapAuthError(err);
  }
}

export async function signIn(email: string, password: string) {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
    return data;
  } catch (err) {
    wrapAuthError(err);
  }
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getCurrentUser() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  return user;
}

export async function getSession() {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  return session;
}

