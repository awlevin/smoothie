import { useEffect } from "react";
import { BlendScreen } from "@/screens/blend";
import { BlenderScreen } from "@/screens/blender";
import { IngredientsScreen } from "@/screens/ingredients";
import { PourScreen } from "@/screens/pour";
import { Rail } from "@/shell/rail";
import { useStore } from "@/state/store";

export function App() {
  const step = useStore((s) => s.step);
  const loadPantry = useStore((s) => s.loadPantry);
  useEffect(() => {
    void loadPantry();
  }, [loadPantry]);
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <Rail />
      {step === "ingredients" && <IngredientsScreen />}
      {step === "blender" && <BlenderScreen />}
      {step === "blend" && <BlendScreen />}
      {step === "pour" && <PourScreen />}
    </div>
  );
}
