import { Canvas, Storyboard } from "tempo-sdk/canvas";
import { defineAsset } from "tempo-sdk/assets";
import { Card, Chip, Message } from "../../../../website/src/ui";
import Gallery from "./Gallery";

export default function SurfacesCanvas() {
  return (
    <Canvas name="Surfaces" backgroundColor="#232323">
      <Storyboard id="surfaces" name="Surfaces and feedback" component={Gallery} layout={{ x: 0, y: 0 }} />
    </Canvas>
  );
}

defineAsset(Card, {
  libraries: ["Design System"],
  usageInstructions: "Bordered content block with a display-font title. Pass href to make the whole card one link. Not for products (use the product tile) or for notices (use Message).",
  variants: { Static: { props: { title: "Shipping", children: "Free over ₹599." } }, Link: { props: { title: "Care & safety", href: "/care", children: "Burn it right." } } },
});
defineAsset(Chip, {
  libraries: ["Design System"],
  usageInstructions: "Toggle chip for picking one answer among a few. Not for navigation (use a link) or status (use Message).",
  variants: { Selected: { props: { selected: true, children: "Evening" } }, Unselected: { props: { children: "Morning" } } },
});
defineAsset(Message, {
  libraries: ["Design System"],
  usageInstructions: "Inline notice in the page flow. Use tone `error` for failures (announced to screen readers). Not a toast and not a modal.",
  variants: { Info: { props: { children: "We will email you when it is back." } }, Error: { props: { tone: "error", children: "Payment failed. You were not charged." } } },
});
