import Link from "next/link";
import { Channel } from "@/components/channel";

export default function DecisionsPage() {
  return (
    <main className="page">
      <div className="mark">
        <span>Kestrel Pay</span>
        <span><Link href="/">Ask</Link></span>
      </div>
      <h1>#decisions</h1>
      <p className="lede">A message here is stored with the wiki. The next question reads it.</p>
      <Channel />
    </main>
  );
}
