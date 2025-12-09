import { NextRequest, NextResponse } from 'next/server';
import { redis, isRedisConfigured } from '@/lib/redis';

export async function POST(request: NextRequest) {
  if (!isRedisConfigured()) {
    return NextResponse.json(
      { error: 'Service de stockage non configuré' },
      { status: 503 }
    );
  }

  try {
    const subscription = await request.json();

    if (!subscription.endpoint) {
      return NextResponse.json(
        { error: 'Subscription invalide' },
        { status: 400 }
      );
    }

    // Stocker la subscription dans Upstash Redis
    // On utilise l'endpoint comme clé (hashé pour la concision)
    const key = `push:${Buffer.from(subscription.endpoint).toString('base64').slice(0, 32)}`;

    await redis.set(key, subscription, {
      ex: 60 * 60 * 24 * 30, // Expire après 30 jours
    });

    // Ajouter à la liste des subscriptions actives
    await redis.sadd('push:subscriptions', key);

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}

// Supprimer une subscription
export async function DELETE(request: NextRequest) {
  if (!isRedisConfigured()) {
    return NextResponse.json(
      { error: 'Service de stockage non configuré' },
      { status: 503 }
    );
  }

  try {
    const { endpoint } = await request.json();

    if (!endpoint) {
      return NextResponse.json(
        { error: 'Endpoint manquant' },
        { status: 400 }
      );
    }

    const key = `push:${Buffer.from(endpoint).toString('base64').slice(0, 32)}`;

    await redis.del(key);
    await redis.srem('push:subscriptions', key);

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}
