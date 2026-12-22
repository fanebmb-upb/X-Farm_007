import { useEffect, useRef, type RefObject } from "react";

export type Stage = {
  id: string;
  /** 0 when the section's top reaches the top of the screen, 1 when its bottom reaches the bottom. */
  progress: number;
};

/** Reports which `[data-stage]` section fills the screen and how far it has been scrolled. */
export function useStages(root: RefObject<HTMLElement | null>, onStage: (stage: Stage) => void) {
  const latest = useRef(onStage);
  useEffect(() => { latest.current = onStage; }, [onStage]);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const height = window.innerHeight;
      const sections = root.current?.querySelectorAll<HTMLElement>("[data-stage]") ?? [];
      let current: Stage | null = null;
      for (const section of sections) {
        const box = section.getBoundingClientRect();
        if (current && box.top > height * 0.5) break;
        const room = box.height - height;
        current = { id: section.dataset.stage ?? "", progress: Math.min(1, Math.max(0, room > 0 ? -box.top / room : 0.5)) };
      }
      if (current) latest.current(current);
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(read); };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", queue); window.removeEventListener("resize", queue); };
  }, [root]);
}
