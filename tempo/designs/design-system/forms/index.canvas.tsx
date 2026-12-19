import { Canvas, Storyboard } from "tempo-sdk/canvas";
import { defineAsset } from "tempo-sdk/assets";
import { TextField } from "../../../../website/src/ui";
import Gallery from "./Gallery";

export default function FormsCanvas() {
  return (
    <Canvas name="Forms" backgroundColor="#232323">
      <Storyboard id="textfield" name="TextField" component={Gallery} layout={{ x: 0, y: 0 }} />
    </Canvas>
  );
}

defineAsset(TextField, {
  libraries: ["Design System"],
  usageInstructions: "Labelled text input or textarea (multiline). Always give a visible label; pass `error` for validation text. Do not use bare inputs or placeholders as labels. Not for choosing among a few options (use Chip).",
  variants: {
    Email: { props: { label: "Email", type: "email", placeholder: "you@example.com" } },
    WithError: { props: { label: "Phone", error: "Enter a 10-digit mobile number" } },
    Multiline: { props: { label: "Gift note", multiline: true } },
  },
});
