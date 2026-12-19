import { Canvas, Storyboard } from "tempo-sdk/canvas";
import { defineAsset } from "tempo-sdk/assets";
import { Button } from "../../../../website/src/ui";
import Gallery from "./Gallery";

export default function ActionsCanvas() {
  return (
    <Canvas name="Actions" backgroundColor="#232323">
      <Storyboard id="button" name="Button" component={Gallery} layout={{ x: 0, y: 0 }} />
    </Canvas>
  );
}

defineAsset(Button, {
  libraries: ["Design System"],
  usageInstructions: "The only action control. Use `primary` for the single main action on a surface (Add to cart, Place order); use `ghost` for every other action. Pass href for navigation. Do not hand-roll pill buttons or use it for toggles (use Chip).",
  variants: {
    Primary: { props: { children: "Add to cart" } },
    Ghost: { props: { variant: "ghost", children: "Keep browsing" } },
    Link: { props: { href: "/", children: "Back to the shop" } },
  },
});
