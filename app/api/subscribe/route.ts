import { NextRequest, NextResponse } from 'next/server';
import { kv } from '@vercel/kv';

export async function POST(request: NextRequest) {
  try {
    const subscription = await request.json();

    if (!subscription.endpoint) {
      return NextResponse.json(
        { error: 'Subscription invalide' },
        { status: 400 }
      );
    }

    // Stocker la subscription dans Vercel KV
    // On utilise l'endpoint comme clé (hashé pour la concision)
    const key = `push:${Buffer.from(subscription.endpoint).toString('base64').slice(0, 32)}`;

    await kv.set(key, subscription, {
      ex: 60 * 60 * 24 * 30, // Expire après 30 jours
    });

    // Ajouter à la liste des subscriptions actives
    await kv.sadd('push:subscriptions', key);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Erreur enregistrement subscription:', error);
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}

// Supprimer une subscription
export async function DELETE(request: NextRequest) {
  try {
    const { endpoint } = await request.json();

    if (!endpoint) {
      return NextResponse.json(
        { error: 'Endpoint manquant' },
        { status: 400 }
      );
    }

    const key = `push:${Buffer.from(endpoint).toString('base64').slice(0, 32)}`;

    await kv.del(key);
    await kv.srem('push:subscriptions', key);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Erreur suppression subscription:', error);
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}