import Tracker from '@/components/tracker';
import DemoShare from '@/components/demo-share';

export default async function TripPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (/^demo-[A-Za-z0-9-]{36}$/.test(token)) return <DemoShare token={token} />;
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) return <Tracker token="" />;
  return <Tracker token={token} />;
}
