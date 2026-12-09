import TallyClient from "@/components/TallyClient";
import { getStandingsPayload } from "@/lib/standingsPayload.server";

export const revalidate = 30;

export default async function HomePage() {
  let initialData = null;
  try {
    const snap = await getStandingsPayload();
    initialData = snap.data;
  } catch {
    // Graceful client-side polling & localStorage fallback if upstream is busy
  }

  return <TallyClient initialData={initialData} />;
}
