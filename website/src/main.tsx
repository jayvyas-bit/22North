import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import CollectionsPage from "./site/CollectionsPage";
import Footer from "./site/Storyboard1";

const footerCss = `
.fm .nf-info a { text-decoration-color: color-mix(in srgb, var(--navy) 40%, transparent); }
.fm .nf-art path[fill="#ffffff"] { fill: var(--cream); }
.fm linearGradient stop, .fm radialGradient stop { stop-color: #f5b020; }
`;
const light = { "--cream": "#F9F4E8", "--navy": "#241C17", "--ember": "#E0A010" } as React.CSSProperties;

function useWidth() {
  const get = () => Math.max(320, Math.min(window.innerWidth, 1440));
  const [w, setW] = useState(get);
  useEffect(() => { const f = () => setW(get()); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  return w;
}

function App() {
  const width = useWidth();
  return (
    <div style={{ display: "flex", justifyContent: "center" }}>
      <CollectionsPage
        width={width}
        footer={
          <div className="fm" style={{ width }}>
            <style>{footerCss}</style>
            <Footer style={{ ...light, width }} />
          </div>
        }
      />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
