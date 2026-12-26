import React from "react";
import { Composition } from "remotion";
import { ModoEscuta, TOTAL } from "./escuta/ModoEscuta";
import { Assistentes, TOTAL_ASSIST } from "./assistentes/Assistentes";
import { ModoRotineiro, TOTAL_ROTINA } from "./rotina/ModoRotineiro";
import { Clinicus, TOTAL_CLINICUS } from "./clinicus/Clinicus";
import { Examinus, TOTAL_EXAMINUS } from "./examinus/Examinus";
import { Mediscuss, TOTAL_MEDISCUSS } from "./mediscuss/Mediscuss";
import { FPS, H, W } from "./theme";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="modo-escuta" component={ModoEscuta} durationInFrames={TOTAL} fps={FPS} width={W} height={H} />
    <Composition id="modo-escuta-stories" component={ModoEscuta} durationInFrames={TOTAL} fps={FPS} width={1080} height={1920} />
    <Composition id="assistentes" component={Assistentes} durationInFrames={TOTAL_ASSIST} fps={FPS} width={W} height={H} />
    <Composition id="assistentes-stories" component={Assistentes} durationInFrames={TOTAL_ASSIST} fps={FPS} width={1080} height={1920} />
    <Composition id="modo-rotineiro" component={ModoRotineiro} durationInFrames={TOTAL_ROTINA} fps={FPS} width={W} height={H} />
    <Composition id="modo-rotineiro-stories" component={ModoRotineiro} durationInFrames={TOTAL_ROTINA} fps={FPS} width={1080} height={1920} />
    <Composition id="clinicus" component={Clinicus} durationInFrames={TOTAL_CLINICUS} fps={FPS} width={W} height={H} />
    <Composition id="clinicus-stories" component={Clinicus} durationInFrames={TOTAL_CLINICUS} fps={FPS} width={1080} height={1920} />
    <Composition id="examinus" component={Examinus} durationInFrames={TOTAL_EXAMINUS} fps={FPS} width={W} height={H} />
    <Composition id="examinus-stories" component={Examinus} durationInFrames={TOTAL_EXAMINUS} fps={FPS} width={1080} height={1920} />
    <Composition id="mediscuss" component={Mediscuss} durationInFrames={TOTAL_MEDISCUSS} fps={FPS} width={W} height={H} />
    <Composition id="mediscuss-stories" component={Mediscuss} durationInFrames={TOTAL_MEDISCUSS} fps={FPS} width={1080} height={1920} />
  </>
);
