'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import DaySection from '@/components/DaySection';
import ScoreStars from '@/components/ScoreStars';
import { usePreferences } from '@/hooks/usePreferences';
import { toNotificationPrefs } from '@/lib/preferences';
import { parisDate, dayLabel } from '@/lib/dates';
import {
  saveForecast,
  loadForecast,
  formatUpdatedAt,
  type ForecastResponse,
} from '@/lib/forecast-cache';

export default function Home() {
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Prévision affichée = dernière gardée dans le navigateur (réseau indisponible)
  const [fromCache, setFromCache] = useState(false);
  const { preferences, loaded } = usePreferences();

  // Les scores sont calculés avec les poids et critères de l'utilisateur
  const fetchData = useCallback(async () => {
    try {
      const prefs = encodeURIComponent(JSON.stringify(toNotificationPrefs(preferences)));
      const res = await fetch(`/api/forecast?prefs=${prefs}`);
      if (!res.ok) throw new Error('Erreur de chargement');
      const json: ForecastResponse = await res.json();
      setData(json);
      setFromCache(false);
      setError(null);
      saveForecast(localStorage, json);
    } catch (err) {
      console.error(err);
      // Hors ligne ou serveur indisponible : dernière prévision connue, si elle existe
      const cached = loadForecast(localStorage);
      if (cached) {
        setData(cached);
        setFromCache(true);
        setError(null);
      } else {
        setError('Impossible de charger les prévisions');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [preferences]);

  // Attendre la lecture des préférences pour ne pas charger deux fois
  useEffect(() => {
    if (loaded) fetchData();
  }, [loaded, fetchData]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  // Jours à partir d'aujourd'hui (date de Paris), triés
  const today = parisDate();
  const sortedDays = data
    ? Object.values(data.scores)
        .filter((day) => day.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 4)
    : [];

  return (
    <main className="min-h-screen pb-20">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-surf-900/95 backdrop-blur-sm border-b border-white/10">
        <div className="px-4 py-3 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-white">Surf Capbreton</h1>
            <p className="text-xs text-white/50">Prévisions des sessions</p>
          </div>
          <Link
            href="/settings"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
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
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          </Link>
        </div>

        {/* Best tomorrow banner */}
        {data?.bestTomorrow && (
          <div className="px-4 py-2 bg-surf-800/50 border-t border-white/5">
            <div className="flex justify-between items-center">
              <span className="text-white/70 text-sm">Meilleure session demain</span>
              <div className="flex items-center gap-2">
                <span className="text-white text-sm font-medium">
                  {data.bestTomorrow.startStr}-{data.bestTomorrow.endStr}
                </span>
                <ScoreStars score={data.bestTomorrow.globalScore} size="sm" />
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Content */}
      <div className="px-4 py-4">
        {/* Refresh button */}
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="w-full mb-4 py-2 text-sm text-white/60 hover:text-white/80 flex items-center justify-center gap-2 transition-colors"
        >
          <svg
            className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          {refreshing ? 'Actualisation...' : 'Actualiser'}
        </button>

        {/* Loading state */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-surf-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-white/50">Chargement des prévisions...</p>
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="bg-red-900/30 border border-red-500/30 rounded-xl p-4 text-center">
            <p className="text-red-300">{error}</p>
            <button
              onClick={handleRefresh}
              className="mt-3 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 rounded-lg text-red-300 text-sm transition-colors"
            >
              Réessayer
            </button>
          </div>
        )}

        {/* Forecast data */}
        {!loading && !error && data && (
          <>
            {fromCache && (
              <div
                role="status"
                className="mb-4 bg-white/5 border border-white/15 rounded-xl p-4 text-sm text-white/80"
              >
                <p className="font-semibold mb-1">📴 Hors ligne</p>
                <p className="text-white/60">
                  Dernières prévisions reçues le {formatUpdatedAt(data.updatedAt)}.
                  Touchez « Actualiser » une fois la connexion revenue.
                </p>
              </div>
            )}

            {data.tidesSource === 'fallback' && (
              <div
                role="alert"
                className="mb-4 bg-amber-900/30 border border-amber-500/30 rounded-xl p-4 text-sm text-amber-200"
              >
                <p className="font-semibold mb-1">⚠️ Horaires de marée indisponibles</p>
                <p className="text-amber-200/80">
                  maree.info n&apos;a pas pu être lu : les sessions ci-dessous reposent sur des
                  marées types et ne sont pas fiables. Les alertes surf sont suspendues ;
                  l&apos;alerte tempête reste active sans le coefficient de marée.
                </p>
              </div>
            )}

            {sortedDays.map((day) => (
              <DaySection key={day.date} day={day} label={dayLabel(day.date, today)} />
            ))}

            {sortedDays.length === 0 && (
              <div className="text-center py-10 text-white/50">
                Aucune prévision disponible
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <footer className="fixed bottom-0 left-0 right-0 bg-surf-900/95 backdrop-blur-sm border-t border-white/10 px-4 py-2 text-center text-xs text-white/30">
        Données Open-Meteo & maree.info
      </footer>
    </main>
  );
}