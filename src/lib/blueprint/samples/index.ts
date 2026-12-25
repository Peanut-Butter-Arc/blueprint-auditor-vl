import type { BlueprintCase } from "@/lib/types";
import { electricalPanelBlueprint } from "./electricalPanel";
import { roboticsPcbBlueprint } from "./roboticsPcb";
import { cleanroomPlanBlueprint } from "./cleanroomPlan";

export const BLUEPRINT_SAMPLES: BlueprintCase[] = [
  electricalPanelBlueprint,
  roboticsPcbBlueprint,
  cleanroomPlanBlueprint,
];

export function getBlueprintSampleById(id: string): BlueprintCase | undefined {
  return BLUEPRINT_SAMPLES.find((b) => b.id === id);
}
