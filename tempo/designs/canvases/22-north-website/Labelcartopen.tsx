// Label for "Cart drawer · Open". Written by canvas_label_storyboards:
// a plain storyboard, it stays where it is when that storyboard moves.
// Target storyboard: "cartopen"
export default function Labelcartopen() {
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
          {"6"}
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
        {"Cart and checkout"}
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
        {"Cart drawer states, then checkout: default, cash on delivery, field errors, payment failed and empty."}
      </span>
    </p>
  );
}
