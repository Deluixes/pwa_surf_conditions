'use client';

import { useState, useEffect, useCallback } from 'react';
import { DEFAULT_PREFERENCES } from '@/lib/config';

export interface ScoringWeights {
  waves: number;
  period: number;
  wind: number;
  sun: number;
  coef: number;
}

export interface Preferences {
  notificationsEnabled: boolean;
  minScore: number;
  preferredSessions: string[];
  minWaveHeight: number;
  maxWindSpeed: number;
  weights: ScoringWeights;
}

const STORAGE_KEY = 'surf-preferences';

export function usePreferences() {
  const [preferences, setPreferencesState] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [loaded, setLoaded] = useState(false);

  // Charger depuis localStorage au montage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        setPreferencesState({ ...DEFAULT_PREFERENCES, ...parsed });
      }
    } catch (error) {
      console.error('Erreur chargement préférences:', error);
    }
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