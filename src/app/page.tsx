import { Clients } from "@/components/landing/clients";
import { Closing, Footer } from "@/components/landing/closing";
import { Currencies } from "@/components/landing/currencies";
import { Faq } from "@/components/landing/faq";
import { Header } from "@/components/landing/header";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/how-it-works/HowItWorks";
import { Pits } from "@/components/landing/pits";
import { Problem } from "@/components/landing/problem";
import { Promises } from "@/components/landing/promises";

export default function Landing() {
  return (
    <main id="landing" className="min-h-screen overflow-x-clip bg-soil text-clay">
      <Header />
      <Hero />
      <Problem />
      <HowItWorks />
      <Pits />
      <Clients />
      <Currencies />
      <Promises />
      <Faq />
      <Closing />
      <Footer />
    </main>
  );
}
