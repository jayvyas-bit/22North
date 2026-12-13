import "../../../../src/index.css";
import { Shell, HomeBody } from "../../../../src/screens";

export default function HomeScreen() {
  return (
    <div className="w-[390px]">
      <Shell active="home" title="Home"><HomeBody /></Shell>
    </div>
  );
}
export const Home = HomeScreen;
