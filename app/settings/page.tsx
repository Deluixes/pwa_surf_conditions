'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePreferences } from '@/hooks/usePreferences';
import { SESSION_TYPES } from '@/lib/config';
import { toNotificationPrefs } from '@/lib/preferences';
import { syncPushSubscription, removePushSubscription } from '@/lib/push-client';

export default function SettingsPage() {
  const { preferences, setPreferences, resetPreferences, loaded } = usePreferences();
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>('default');
  const [pushError, setPushError] = useState<string | null>(null);

  useEffect(() => {
    if ('Notification' in window) {
      setNotifPermission(Notification.permission);
    }
  }, []);

  // Le serveur suit l'interrupteur et les préférences : abonnement (avec les
  // préférences à jour) ou désabonnement, regroupés pendant les réglages au curseur
  useEffect(() => {
    if (!loaded || notifPermission !== 'granted') return;
    const timer = setTimeout(() => {
      const action = preferences.notificationsEnabled
        ? syncPushSubscription(toNotificationPrefs(preferences))
        : removePushSubscription();
      action
        .then(() => setPushError(null))
        .catch((error) => {
          console.error('Erreur abonnement push:', error);
          setPushError("Impossible d'enregistrer l'abonnement aux alertes. Réessayez plus tard.");
        });
    }, 800);
    return () => clearTimeout(timer);
  }, [loaded, notifPermission, preferences]);

  const requestNotificationPermission = async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      setNotifPermission(permission);
      if (permission === 'granted') {
        // L'effet ci-dessus crée l'abonnement
        setPreferences({ notificationsEnabled: true });
      }
    }
  };

  const toggleSession = (sessionType: string) => {
    const current = preferences.preferredSessions;
    const updated = current.includes(sessionType)
      ? current.filter((s) => s !== sessionType)
      : [...current, sessionType];
    setPreferences({ preferredSessions: updated });
  };

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-surf-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <main className="min-h-screen pb-10">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-surf-900/95 backdrop-blur-sm border-b border-white/10">
        <div className="px-4 py-3 flex items-center gap-3">
          <Link
            href="/"
            className="p-2 -ml-2 rounded-lg hover:bg-white/10 transition-colors"
          >
            <svg
              className="w-6 h-6 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </Link>
          <h1 className="text-xl font-bold text-white">Paramètres</h1>
        </div>
      </header>

      <div className="px-4 py-4 space-y-6">
        {/* Notifications */}
        <section className="bg-white/5 rounded-xl p-4">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
            <span>🔔</span> Notifications
          </h2>

          <div className="space-y-4">
            {/* Toggle notifications */}
            <div className="flex justify-between items-center">
              <span className="text-white/80">Activer les alertes</span>
              {notifPermission === 'granted' ? (
                <button
                  onClick={() =>
                    setPreferences({
                      notificationsEnabled: !preferences.notificationsEnabled,
                    })
                  }
                  className={`w-12 h-6 rounded-full transition-colors ${
                    preferences.notificationsEnabled ? 'bg-green-500' : 'bg-white/20'
                  }`}
                >
                  <div
                    className={`w-5 h-5 bg-white rounded-full transition-transform ${
                      preferences.notificationsEnabled
                        ? 'translate-x-6'
                        : 'translate-x-0.5'
                    }`}
                  />
                </button>
              ) : (
                <button
                  onClick={requestNotificationPermission}
                  className="px-3 py-1 bg-surf-600 hover:bg-surf-500 rounded-lg text-sm text-white transition-colors"
                >
                  Autoriser
                </button>
              )}
            </div>

            {notifPermission === 'denied' && (
              <p className="text-red-400 text-sm">
                Notifications bloquées. Activez-les dans les paramètres de votre navigateur.
              </p>
            )}

            {pushError && <p className="text-red-400 text-sm">{pushError}</p>}

            {/* Score minimum */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white/80">Score minimum pour alerter</span>
                <span className="text-white font-medium">{preferences.minScore}/10</span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                step="1"
                value={preferences.minScore}
                onChange={(e) =>
                  setPreferences({ minScore: parseInt(e.target.value) })
                }
                className="w-full accent-surf-500"
              />
            </div>
          </div>
        </section>

        {/* Sessions préférées */}
        <section className="bg-white/5 rounded-xl p-4">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
            <span>🏄</span> Sessions préférées
          </h2>

          <div className="space-y-3">
            {Object.values(SESSION_TYPES).map((type) => (
              <button
                key={type}
                onClick={() => toggleSession(type)}
                className={`w-full flex justify-between items-center p-3 rounded-lg transition-colors ${
                  preferences.preferredSessions.includes(type)
                    ? 'bg-surf-600/50 border border-surf-500/50'
                    : 'bg-white/5 border border-transparent'
                }`}
              >
                <span className="text-white capitalize">{type}</span>
                {preferences.preferredSessions.includes(type) && (
                  <svg
                    className="w-5 h-5 text-green-400"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* Conditions */}
        <section className="bg-white/5 rounded-xl p-4">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
            <span>🌊</span> Conditions
          </h2>
          <p className="text-white/50 text-sm mb-4">
            Avec les sessions préférées, ces conditions choisissent la meilleure
            session de demain (bandeau d&apos;accueil et alertes).
          </p>

          <div className="space-y-4">
            {/* Vagues minimum */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white/80">Vagues minimum</span>
                <span className="text-white font-medium">{preferences.minWaveHeight}m</span>
              </div>
              <input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={preferences.minWaveHeight}
                onChange={(e) =>
                  setPreferences({ minWaveHeight: parseFloat(e.target.value) })
                }
                className="w-full accent-surf-500"
              />
            </div>

            {/* Vent maximum */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white/80">Vent maximum</span>
                <span className="text-white font-medium">{preferences.maxWindSpeed} km/h</span>
              </div>
              <input
                type="range"
                min="10"
                max="50"
                step="5"
                value={preferences.maxWindSpeed}
                onChange={(e) =>
                  setPreferences({ maxWindSpeed: parseInt(e.target.value) })
                }
                className="w-full accent-surf-500"
              />
            </div>
          </div>
        </section>

        {/* Coefficients de scoring */}
        <section className="bg-white/5 rounded-xl p-4">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
            <span>⚖️</span> Coefficients de scoring
          </h2>
          <p className="text-white/50 text-sm mb-4">
            Personnalisez l&apos;importance de chaque critère dans le calcul du score.
          </p>

          <div className="space-y-4">
            {/* Vagues */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white/80">🌊 Vagues</span>
                <span className="text-white font-medium">{preferences.weights.waves}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={preferences.weights.waves}
                onChange={(e) =>
                  setPreferences({
                    weights: { ...preferences.weights, waves: parseInt(e.target.value) },
                  })
                }
                className="w-full accent-surf-500"
              />
            </div>

            {/* Période */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white/80">📊 Période</span>
                <span className="text-white font-medium">{preferences.weights.period}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={preferences.weights.period}
                onChange={(e) =>
                  setPreferences({
                    weights: { ...preferences.weights, period: parseInt(e.target.value) },
                  })
                }
                className="w-full accent-surf-500"
              />
            </div>

            {/* Vent */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white/80">💨 Vent</span>
                <span className="text-white font-medium">{preferences.weights.wind}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={preferences.weights.wind}
                onChange={(e) =>
                  setPreferences({
                    weights: { ...preferences.weights, wind: parseInt(e.target.value) },
                  })
                }
                className="w-full accent-surf-500"
              />
            </div>

            {/* Météo */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white/80">☀️ Météo</span>
                <span className="text-white font-medium">{preferences.weights.sun}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={preferences.weights.sun}
                onChange={(e) =>
                  setPreferences({
                    weights: { ...preferences.weights, sun: parseInt(e.target.value) },
                  })
                }
                className="w-full accent-surf-500"
              />
            </div>

            {/* Coefficient marée */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white/80">🌙 Coef. marée</span>
                <span className="text-white font-medium">{preferences.weights.coef}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={preferences.weights.coef}
                onChange={(e) =>
                  setPreferences({
                    weights: { ...preferences.weights, coef: parseInt(e.target.value) },
                  })
                }
                className="w-full accent-surf-500"
              />
            </div>

            {/* Total */}
            <div className="pt-2 border-t border-white/10">
              <div className="flex justify-between items-center">
                <span className="text-white/60">Total</span>
                <span
                  className={`font-medium ${
                    preferences.weights.waves +
                      preferences.weights.period +
                      preferences.weights.wind +
                      preferences.weights.sun +
                      preferences.weights.coef ===
                    100
                      ? 'text-green-400'
                      : 'text-yellow-400'
                  }`}
                >
                  {preferences.weights.waves +
                    preferences.weights.period +
                    preferences.weights.wind +
                    preferences.weights.sun +
                    preferences.weights.coef}
                  %
                </span>
              </div>
              <p className="text-white/40 text-xs mt-1">
                Le total sera normalisé à 100% automatiquement.
              </p>
            </div>
          </div>
        </section>

        {/* Réinitialiser */}
        <button
          onClick={resetPreferences}
          className="w-full py-3 text-red-400 hover:text-red-300 text-sm transition-colors"
        >
          Réinitialiser les paramètres
        </button>
      </div>
    </main>
  );
}