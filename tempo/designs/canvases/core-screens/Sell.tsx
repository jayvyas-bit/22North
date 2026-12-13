import "../../../../src/index.css";
import { Shell, SellBody } from "../../../../src/screens";

export default function SellScreen() {
  return (
    <div className="w-[390px]">
      <Shell active="sell" title="Sell"><SellBody /></Shell>
    </div>
  );
}
export const Sell = SellScreen;
