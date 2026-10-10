import Tracker from '@/components/tracker';

export default async function TripPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) return <Tracker token="" />;
  return <Tracker token={token} />;
}
