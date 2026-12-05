const { createClient } = require("@supabase/supabase-js");
const { safeStorage } = require("electron");
const path = require("path");
const fs = require("fs");
const { config } = require("./config");
const { ensureDir } = require("./persistence");

function sessionFile(userDataPath) {
  return path.join(userDataPath, "auth-session.bin");
}

function encodeSession(session) {
  const raw = Buffer.from(JSON.stringify(session), "utf8");
  if (safeStorage.isEncryptionAvailable()) {
    return safeStorage.encryptString(raw.toString("utf8"));
  }
  return raw;
}

function decodeSession(buf) {
  try {
    if (safeStorage.isEncryptionAvailable()) {
      const text = safeStorage.decryptString(buf);
      return JSON.parse(text);
    }
    return JSON.parse(buf.toString("utf8"));
  } catch {
    return null;
  }
}

function saveSession(userDataPath, session) {
  ensureDir(userDataPath);
  const payload = {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    user: {
      id: session.user?.id,
      email: session.user?.email,
    },
  };
  fs.writeFileSync(sessionFile(userDataPath), encodeSession(payload));
}

function clearSession(userDataPath) {
  try {
    fs.unlinkSync(sessionFile(userDataPath));
  } catch {
    /* ignore */
  }
}

function loadStoredSession(userDataPath) {
  try {
    const file = sessionFile(userDataPath);
    if (!fs.existsSync(file)) return null;
    return decodeSession(fs.readFileSync(file));
  } catch {
    return null;
  }
}

function createAuth(userDataPath) {
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  const supabase = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });

  let currentSession = null;
  let currentUser = null;

  async function applySession(session) {
    if (!session?.access_token) {
      currentSession = null;
      currentUser = null;
      clearSession(userDataPath);
      return null;
    }
    currentSession = session;
    currentUser = session.user ?? null;
    saveSession(userDataPath, session);
    return {
      email: currentUser?.email ?? null,
      userId: currentUser?.id ?? null,
      accessToken: session.access_token,
    };
  }

  async function restore() {
    const stored = loadStoredSession(userDataPath);
    if (!stored?.refresh_token && !stored?.access_token) return null;
    const { data, error } = await supabase.auth.setSession({
      access_token: stored.access_token,
      refresh_token: stored.refresh_token,
    });
    if (error || !data.session) {
      clearSession(userDataPath);
      return null;
    }
    return applySession(data.session);
  }

  async function signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(email || "").trim(),
      password: String(password || ""),
    });
    if (error) throw new Error(error.message);
    return applySession(data.session);
  }

  async function signOut() {
    try {
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    currentSession = null;
    currentUser = null;
    clearSession(userDataPath);
  }

  async function getAccessToken() {
    if (!currentSession) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) return currentSession.access_token ?? null;
    await applySession(data.session);
    return data.session.access_token;
  }

  function getUser() {
    return currentUser
      ? { email: currentUser.email, userId: currentUser.id }
      : null;
  }

  return {
    restore,
    signIn,
    signOut,
    getAccessToken,
    getUser,
  };
}

module.exports = { createAuth };
