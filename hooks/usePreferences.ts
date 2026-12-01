'use client';

import { useState, useEffect, useCallback } from 'react';
import { DEFAULT_PREFERENCES, sanitizePrefs, type Preferences } from '@/lib/preferences';

export type { ScoringWeights, Preferences } from '@/lib/preferences';

const STORAGE_KEY = 'surf-preferences';

// Lecture assainie du localStorage (valeurs par défaut pour tout champ absent ou invalide)
export function readStoredPreferences(): Preferences {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return {
        notificationsEnabled: parsed?.notificationsEnabled !== false,
        ...sanitizePrefs(parsed),
      };
    }
  } catch (error) {
    console.error('Erreur chargement préférences:', error);
  }
  return DEFAULT_PREFERENCES;
}

export function usePreferences() {
  const [preferences, setPreferencesState] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [loaded, setLoaded] = useState(false);

  // Charger depuis localStorage au montage
  useEffect(() => {
    setPreferencesState(readStoredPreferences());
    setLoaded(true);
  }, []);

  // Sauvegarder dans localStorage
  const setPreferences = useCallback((newPrefs: Partial<Preferences>) => {
    setPreferencesState((prev) => {
      const updated = { ...prev, ...newPrefs };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch (error) {
        console.error('Erreur sauvegarde préférences:', error);
      }
      return updated;
    });
  }, []);

  // Réinitialiser aux valeurs par défaut
  const resetPreferences = useCallback(() => {
    setPreferencesState(DEFAULT_PREFERENCES);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PREFERENCES));
    } catch (error) {
      console.error('Erreur réinitialisation préférences:', error);
    }
  }, []);

  return {
    preferences,
    setPreferences,
    resetPreferences,
    loaded,
  };
}
