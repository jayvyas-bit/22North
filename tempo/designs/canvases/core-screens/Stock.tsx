import "../../../../src/index.css";
import { Shell, StockBody } from "../../../../src/screens";

export default function StockScreen() {
  return (
    <div className="w-[390px]">
      <Shell active="stock" title="Stock"><StockBody /></Shell>
    </div>
  );
}
export const Stock = StockScreen;
