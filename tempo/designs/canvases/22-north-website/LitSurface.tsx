import { forwardRef, type CSSProperties, type ReactNode } from "react";
import { useLights, useLightsReveal, NIGHT_PAGE } from "./lights";

// The one surface every page sits on. It follows the site-wide lights toggle (night palette) and
// registers the soft reveal, so a page gets both by using this instead of a bare div.
type Props = { className?: string; style?: CSSProperties; children?: ReactNode };

const LitSurface = forwardRef<HTMLDivElement, Props>(function LitSurface({ className, style, children }, ref) {
  const [lights] = useLights();
  useLightsReveal();
  return <div ref={ref} className={className} style={{ ...style, ...(lights ? {} : NIGHT_PAGE) }}>{children}</div>;
});
export default LitSurface;
