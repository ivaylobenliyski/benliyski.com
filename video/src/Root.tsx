import { Composition } from "remotion";
import { TokenReel, TOKEN_REEL_FRAMES } from "./token/TokenReel";
import { FPS, HEIGHT, WIDTH } from "./brand";

export const Root: React.FC = () => (
  <>
    <Composition
      id="token"
      component={TokenReel}
      durationInFrames={TOKEN_REEL_FRAMES}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
    />
  </>
);
