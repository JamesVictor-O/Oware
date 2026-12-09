import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";

export default function PayNotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-page px-4 py-10">
      <div className="flex w-full max-w-[420px] flex-col items-center gap-5 rounded-[2.25rem] bg-clay p-8 text-center shadow-[0_30px_80px_-40px_rgba(16,22,15,0.45)]">
        <div className="relative">
          <LogoMark size={72} className="opacity-25" />
          <span className="absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full bg-soil font-display text-sm font-bold text-clay">
            ?
          </span>
        </div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">No one here yet.</h1>
        <p className="text-pretty text-muted">
          This payment link doesn&apos;t exist. Check the spelling with the person who sent it to you.
        </p>
        <div className="mt-2 flex w-full flex-col gap-2.5">
          <Link href="/start" className="flex h-13 items-center justify-center rounded-full bg-soil font-semibold text-clay">
            Get your own link
          </Link>
          <Link href="/" className="flex h-13 items-center justify-center rounded-full text-sm font-medium text-muted hover:text-soil">
            What is Oware?
          </Link>
        </div>
      </div>
    </main>
  );
}
