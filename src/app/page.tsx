import fixture from "../../contracts/p0/fixture-v0.1.json";
import { RecordRoom } from "@/components/playhead/record-room";

export default function Page() {
  return <RecordRoom pack={fixture} />;
}
