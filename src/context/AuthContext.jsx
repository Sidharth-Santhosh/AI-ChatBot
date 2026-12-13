import { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../firebase/config';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  useEffect(() => {
    if (!auth) {
      return;
    }

    // Listen for login, signup, and logout changes automatically
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  async function signup(email, password, displayName) {
    if (!auth) {
      throw new Error('Firebase is not configured. Please check your .env.local file.');
    }
    const credentials = await createUserWithEmailAndPassword(auth, email, password);
    if (displayName && displayName.trim()) {
      await updateProfile(credentials.user, { displayName: displayName.trim() });
      // Update local state so displayName appears immediately
      setUser({ ...credentials.user, displayName: displayName.trim() });
    }
    return credentials;
  }

  function login(email, password) {
    if (!auth) {
      throw new Error('Firebase is not configured. Please check your .env.local file.');
    }
    return signInWithEmailAndPassword(auth, email, password);
  }

  function logout() {
    if (!auth) return Promise.resolve();
    return signOut(auth);
  }

  async function getIdToken() {
    if (!auth?.currentUser) return null;
    return auth.currentUser.getIdToken();
  }

  const value = {
    user,
    loading,
    isFirebaseConfigured,
    signup,
    login,
    logout,
    getIdToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return context;
}
