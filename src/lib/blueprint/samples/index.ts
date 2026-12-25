import type { BlueprintCase } from "@/lib/types";
import { sumoV2CompactBlueprint } from "./sumoV2Compact";
import { sumoV21FixedBlueprint } from "./sumoV21Fixed";
import { sumoV1Blueprint } from "./sumoV1";
import { electricalPanelBlueprint } from "./electricalPanel";
import { roboticsPcbBlueprint } from "./roboticsPcb";
import { cleanroomPlanBlueprint } from "./cleanroomPlan";

export const BLUEPRINT_SAMPLES: BlueprintCase[] = [
  sumoV2CompactBlueprint,
  sumoV21FixedBlueprint,
  sumoV1Blueprint,
  electricalPanelBlueprint,
  roboticsPcbBlueprint,
  cleanroomPlanBlueprint,
];

export function getBlueprintSampleById(id: string): BlueprintCase | undefined {
  return BLUEPRINT_SAMPLES.find((b) => b.id === id);
}
