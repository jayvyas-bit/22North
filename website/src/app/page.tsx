import Home from "./Home";
import { getContent } from "../server/content";
export default async function Page() { return <Home copy={(await getContent()).hero} />; }
