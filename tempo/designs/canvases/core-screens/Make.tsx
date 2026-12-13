import "../../../../src/index.css";
import { Shell, MakeBody } from "../../../../src/screens";

export default function MakeScreen() {
  return (
    <div className="w-[390px]">
      <Shell active="make" title="Make"><MakeBody /></Shell>
    </div>
  );
}
export const Make = MakeScreen;
