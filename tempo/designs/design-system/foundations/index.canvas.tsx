import { Canvas, Storyboard } from "tempo-sdk/canvas";
import { defineAsset } from "tempo-sdk/assets";
import Tokens from "./Tokens";

export default function FoundationsCanvas() {
  return (
    <Canvas name="Foundations" backgroundColor="#232323">
      <Storyboard id="tokens" name="Tokens" component={Tokens} layout={{ x: 0, y: 0 }} />
    </Canvas>
  );
}

defineAsset(FoundationsCanvas, {
  libraries: ["Design System"],
  usageInstructions: "Reference for the 22° North palette, type, spacing, radius and night-mode tokens (website/src/ui/tokens.css). Use these names instead of raw hex values. Not a component: do not insert it into a page.",
});
