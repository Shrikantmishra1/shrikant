import { NextResponse } from 'next/server';
import { getScores, SPORTS } from '@/lib/sports';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const sport = new URL(req.url).searchParams.get('sport') || 'cricket';
  if (!SPORTS.some((s) => s.id === sport)) return NextResponse.json({ error: 'Unknown sport' }, { status: 400 });
  const data = await getScores(sport);
  return NextResponse.json(data, { headers: { 'Cache-Control': 'public, s-maxage=20, stale-while-revalidate=20' } });
}
