import { useEffect, useRef, useState } from "react";
import type { Item } from "../styling/engine";
import type { mountOutfitScene } from "./outfit-scene";

export function useOutfitScene(items: Item[], onFailure: (mode: "fallback") => void) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [viewer, setViewer] = useState<Awaited<ReturnType<typeof mountOutfitScene>> | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let scene: Awaited<ReturnType<typeof mountOutfitScene>> | undefined;
    function showFallback() {
      if (!signal.aborted) onFailure("fallback");
    }

    void import("./outfit-scene").then(async ({ mountOutfitScene }) => {
      if (signal.aborted || !canvas.current) return;
      scene = await mountOutfitScene(canvas.current, showFallback, signal);
      if (signal.aborted) {
        scene.dispose();
        return;
      }
      setViewer(scene);
    }).catch(showFallback);

    return () => {
      controller.abort();
      scene?.dispose();
    };
  }, [onFailure]);

  useEffect(() => { viewer?.setOutfit(items); }, [viewer, items]);
  return { canvas, viewer };
}
