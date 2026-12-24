import React from "react";
import { Composition } from "remotion";
import { ModoEscuta, TOTAL } from "./escuta/ModoEscuta";
import { FPS, H, W } from "./theme";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="modo-escuta" component={ModoEscuta} durationInFrames={TOTAL} fps={FPS} width={W} height={H} />
    <Composition id="modo-escuta-stories" component={ModoEscuta} durationInFrames={TOTAL} fps={FPS} width={1080} height={1920} />
  </>
);
