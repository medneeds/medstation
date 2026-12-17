import { useEffect, useState } from "react";
import type { GlassTone } from "@/lib/navigation";

const FILES = import.meta.glob("@/assets/robot/*/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const src = (tone: GlassTone, name: string) => FILES[`/src/assets/robot/${tone}/${name}.webp`];

/** Cenas. "acena" é montada em camadas (corpo, cabeça e olhos) para inclinar a cabeça e piscar. */
export type RobotScene = "acena" | "notebook" | "tablet" | "pensa" | "anda";
const POSES: Record<Exclude<RobotScene, "acena">, { files: string[]; label: string; motion: string }> = {
  notebook: { files: ["laptop"], label: "digitando no notebook", motion: "animate-robot-type" },
  tablet: { files: ["tablet"], label: "mexendo no tablet", motion: "animate-robot-float" },
  pensa: { files: ["thinking"], label: "pensativo", motion: "origin-bottom animate-robot-ponder" },
  // Caminha no lugar: alterna os dois passos com um leve sobe e desce.
  anda: { files: ["walking", "walking-b"], label: "caminhando", motion: "animate-robot-step" },
};
const filesOf = (scene: RobotScene) => (scene === "acena" ? ["body", "head", "eyes"] : POSES[scene].files);
const ALL: RobotScene[] = ["acena", "notebook", "tablet", "pensa", "anda"];
const SCENE_MS = 6000;

// Imagem já decodificada entra inteira e em movimento; sem isso ela aparecia aos pedaços e engasgava.
const ready = new Set<string>();
const loading = new Map<string, Promise<void>>();
const sceneKey = (tone: GlassTone, scene: RobotScene) => `${tone}/${scene}`;
export function preloadRobot(tone: GlassTone, scene: RobotScene = "acena"): Promise<void> {
  const key = sceneKey(tone, scene);
  let p = loading.get(key);
  if (!p) {
    p = Promise.all(filesOf(scene).map((f) => {
      const img = new Image();
      img.src = src(tone, f);
      return img.decode().catch(() => undefined);
    })).then(() => { ready.add(key); });
    loading.set(key, p);
  }
  return p;
}

const stillOnly = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Robozinho da MedStation, na cor da área. Com mais de uma cena ele alterna entre elas; as seguintes só são
 * baixadas depois da primeira aparecer. Com "reduzir movimento" ligado no aparelho, fica parado na primeira.
 */
export function Robot({ tone = "verde", scenes = ALL, className = "" }: { tone?: GlassTone; scenes?: RobotScene[]; className?: string }) {
  const [still] = useState(stillOnly);
  const list = still ? scenes.slice(0, 1) : scenes;
  const [index, setIndex] = useState(0);
  const [, refresh] = useState(0);
  const first = list[0];
  const shown = ready.has(sceneKey(tone, first));
  const key = list.join();

  useEffect(() => {
    let active = true;
    const bump = () => { if (active) refresh((n) => n + 1); };
    void preloadRobot(tone, first).then(async () => {
      bump();
      for (const s of key.split(",").slice(1) as RobotScene[]) { await preloadRobot(tone, s); bump(); }
    });
    return () => { active = false; };
  }, [tone, first, key]);

  useEffect(() => {
    if (list.length < 2) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      // Só passa para uma cena que já está pronta.
      setIndex((i) => {
        const next = (i + 1) % list.length;
        return ready.has(sceneKey(tone, list[next])) ? next : 0;
      });
    }, SCENE_MS);
    return () => window.clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tone, key]);

  const scene = list[Math.min(index, list.length - 1)];
  const layer = "pointer-events-none absolute inset-0 h-full w-full select-none object-contain";
  const pic = (name: string, extra = "") => <img src={src(tone, name)} alt="" width={600} height={600} draggable={false} className={`${layer} ${extra}`} />;

  return (
    <div role="img" aria-label={`Robozinho da MedStation${scene === "acena" ? "" : ` ${POSES[scene].label}`}`} className={`relative ${className}`}>
      {shown && (
        <div className="absolute inset-0 motion-safe:animate-robot-enter">
          <div className="robot-shadow" aria-hidden="true" />
          {list.filter((s) => ready.has(sceneKey(tone, s))).map((s) => {
            const on = s === scene;
            const pose = s === "acena" ? null : POSES[s];
            return (
              <div key={s} aria-hidden="true" className={`absolute inset-0 transition-opacity duration-500 ease-out ${on ? "opacity-100" : "opacity-0"}`}>
                {pose ? (
                  <div className={`absolute inset-0 will-change-transform ${on && !still ? pose.motion : ""}`}>
                    {pic(pose.files[0], on && !still && pose.files[1] ? "animate-robot-frame-a" : "")}
                    {pose.files[1] && pic(pose.files[1], `opacity-0 ${on && !still ? "animate-robot-frame-b" : ""}`)}
                  </div>
                ) : (
                  <div className={`absolute inset-0 will-change-transform ${on ? "motion-safe:animate-robot-float" : ""}`}>
                    {pic("body")}
                    <svg viewBox="0 0 400 400" className={layer}>
                      <g transform="translate(182.6 232.4)" strokeLinejoin="round" fill="none" stroke="#ffffff">
                        <path d="M14 22 L20 11 L26 22 Z" strokeWidth="1.6" />
                        <path d="M6 22 L13 8 L20 22 Z" strokeWidth="1.8" />
                      </g>
                    </svg>
                    <div className={`absolute inset-0 origin-[50%_52%] ${on ? "motion-safe:animate-robot-head" : ""}`}>
                      {pic("head")}
                      {pic("eyes", `origin-[50%_35.5%] ${on ? "motion-safe:animate-robot-blink" : ""}`)}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
