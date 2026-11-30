import Link from "next/link";

export function SiteMark() {
  return (
    <div className="mark">
      <span>Kestrel Pay</span>
      <nav>
        <Link href="/">Ask</Link>
        <Link href="/model">Model</Link>
        <Link href="/decisions">#decisions</Link>
      </nav>
    </div>
  );
}
