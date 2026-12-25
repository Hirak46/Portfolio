import Navigation from "@/components/layout/Navigation";
import Hero from "@/components/sections/Hero";
import Publications from "@/components/sections/Publications";
import Projects from "@/components/sections/Projects";
import About from "@/components/sections/About";
import Experience from "@/components/sections/Experience";
import Contact from "@/components/sections/Contact";

export default function Home() {
  return (
    <main className="min-h-screen">
      <Navigation />
      <Hero />
      <Publications />
      <Projects />
      <About />
      <Experience />
      <Contact />
    </main>
  );
}
