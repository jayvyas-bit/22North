// Label for "Filters · Photo tiles · Light". Written by canvas_label_storyboards:
// a plain storyboard, it stays where it is when that storyboard moves.
// Target storyboard: "filters-tiles-light"
export default function Labelfilters_tiles_light() {
  return (
    <p
      style={{
        display: "block",
        width: "640px",
        boxSizing: "border-box",
        margin: 0,
        padding: 0,
        fontFamily:
          'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
        textAlign: "left",
      }}
    >
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: "20px",
          marginBottom: "26px",
        }}
      >
        <span
          style={{
            flex: "none",
            boxSizing: "border-box",
            width: "44px",
            height: "44px",
            borderRadius: "999px",
            border: "2px solid #8E8E96",
            color: "#8E8E96",
            fontSize: "22px",
            lineHeight: "1",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {"4"}
        </span>
        <span
          style={{ flex: "1", height: "2px", background: "rgba(255, 255, 255, 0.14)" }}
        />
      </span>
      <span
        style={{
          display: "block",
          color: "#F4F4F5",
          fontSize: "58px",
          lineHeight: "66px",
          fontWeight: 650,
          letterSpacing: "-0.02em",
        }}
      >
        {"Collections"}
      </span>
      <span
        style={{
          display: "block",
          marginTop: "18px",
          color: "#A1A1AA",
          fontSize: "32px",
          lineHeight: "48px",
        }}
      >
        {"Filters and the product grid, including the added-to-cart state."}
      </span>
    </p>
  );
}
