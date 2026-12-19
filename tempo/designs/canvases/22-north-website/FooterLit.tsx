import Footer from "./Storyboard1";
import { useLights, NIGHT_FOOTER } from "./lights";

// The footer follows the site's lights: its own palette while on, the night palette while off.
export default function FooterLit({ mode, width }: { mode: React.CSSProperties; width: number }) {
  const [lights] = useLights();
  return <Footer style={{ ...(lights ? mode : NIGHT_FOOTER), width }} />;
}
