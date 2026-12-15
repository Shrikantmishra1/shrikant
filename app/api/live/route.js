import { NextResponse } from 'next/server';
import { getLiveCount } from '@/lib/sports';

export const dynamic = 'force-dynamic';

// Tiny endpoint used by the header "Sports" link to decide whether to show the red LIVE dot.
export async function GET() {
  const count = await getLiveCount().catch(() => 0);
  return NextResponse.json({ count }, { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=30' } });
}
