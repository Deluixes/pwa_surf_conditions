'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import DaySection from '@/components/DaySection';
import ScorePill from '@/components/ScorePill';
import { GearIcon, RefreshIcon } from '@/components/icons';
import { usePreferences } from '@/hooks/usePreferences';
import { toNotificationPrefs } from '@/lib/preferences';
import { parisDate, dayLabel } from '@/lib/dates';
import { daySessionsKey } from '@/lib/ui/format';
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
      {/* En-tête */}
      <header className="sticky top-0 z-10 border-b border-white/10 bg-ocean-950/70 backdrop-blur-md">
        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight">Capbreton</h1>
            <p className="text-[11px] font-medium tracking-wide text-white/55">PRÉVISIONS SURF</p>
          </div>
          <Link
            href="/settings"
            aria-label="Paramètres"
            className="grid h-9 w-9 place-items-center rounded-xl bg-white/[.08] transition-colors hover:bg-white/15"
          >
            <GearIcon className="h-[18px] w-[18px]" />
          </Link>
        </div>

        {/* Meilleure session de demain, sur une ligne */}
        {data?.bestTomorrow && (
          <div className="flex items-center justify-between border-t border-white/5 px-4 py-1.5 text-sm">
            <span className="text-white/65">Meilleure session demain</span>
            <span className="flex items-center gap-2 font-medium">
              {data.bestTomorrow.startStr} – {data.bestTomorrow.endStr}
              <ScorePill score={data.bestTomorrow.globalScore} />
            </span>
          </div>
        )}
      </header>

      <div className="px-4 py-4">
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="mb-3 flex w-full items-center justify-center gap-2 py-2 text-sm text-white/60 transition-colors hover:text-white/85"
        >
          <RefreshIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Actualisation...' : 'Actualiser'}
        </button>

        {loading && (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-ocean-accent border-t-transparent" />
            <p className="text-white/50">Chargement des prévisions...</p>
          </div>
        )}

        {error && !loading && (
          <div className="glass p-4 text-center">
            <p className="text-[#fca5a5]">{error}</p>
            <button
              onClick={handleRefresh}
              className="mt-3 rounded-lg bg-white/10 px-4 py-2 text-sm transition-colors hover:bg-white/15"
            >
              Réessayer
            </button>
          </div>
        )}

        {!loading && !error && data && (
          <>
            {fromCache && (
              <div role="status" className="glass mb-4 p-4 text-sm">
                <p className="mb-1 font-semibold">Hors ligne</p>
                <p className="text-white/60">
                  Dernières prévisions reçues le {formatUpdatedAt(data.updatedAt)}.
                  Touchez « Actualiser » une fois la connexion revenue.
                </p>
              </div>
            )}

            {data.tidesSource === 'fallback' && (
              <div
                role="alert"
                className="mb-4 rounded-[20px] border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-200"
              >
                <p className="mb-1 font-semibold">Horaires de marée indisponibles</p>
                <p className="text-amber-200/80">
                  maree.info n&apos;a pas pu être lu : les sessions ci-dessous reposent sur des
                  marées types et ne sont pas fiables. Les alertes surf sont suspendues ;
                  l&apos;alerte tempête reste active sans le coefficient de marée.
                </p>
              </div>
            )}

            {sortedDays.map((day) => (
              <DaySection key={daySessionsKey(day)} day={day} label={dayLabel(day.date, today)} />
            ))}

            {sortedDays.length === 0 && (
              <div className="py-10 text-center text-white/50">Aucune prévision disponible</div>
            )}
          </>
        )}
      </div>

      <footer className="fixed bottom-0 left-0 right-0 border-t border-white/10 bg-ocean-950/80 px-4 py-2 text-center text-xs text-white/35 backdrop-blur-md">
        Données Open-Meteo & maree.info
      </footer>
    </main>
  );
}
