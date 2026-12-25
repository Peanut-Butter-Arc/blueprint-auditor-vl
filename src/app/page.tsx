import { BLUEPRINT_SAMPLES } from "@/lib/blueprint/samples";
import { getSystemStatus } from "@/lib/nebius/client";
import { WorkbenchShell } from "@/components/WorkbenchShell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialStatus = await getSystemStatus(false);

  return (
    <WorkbenchShell
      initialBlueprints={BLUEPRINT_SAMPLES}
      initialStatus={initialStatus}
    />
  );
}
