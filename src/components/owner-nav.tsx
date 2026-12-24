import Link from "next/link";

const links = [
  ["Overview", "/owner"],
  ["Models", "/owner/models"],
  ["Users", "/owner/users"],
  ["Payments", "/owner/payments"],
  ["Redeem codes", "/owner/redeem-codes"],
];

export function OwnerNav() {
  return <nav className="flex flex-wrap gap-2 border-b border-white/10 py-4">
    {links.map(([label,href])=><Link key={href} href={href} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300 hover:border-violet-400/40 hover:text-white">{label}</Link>)}
  </nav>;
}