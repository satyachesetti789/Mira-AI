import { useEffect, useState } from "react";
import { Nav, DemoModal, Footer } from "./components/chrome";
import Hero from "./components/Hero";
import { Industries } from "./components/Industries";
import { Pillars, HowItWorks, Scenarios, Compliance } from "./components/Sections";
import Console from "./components/Console";
import { Pricing, Hosting, Faq, Cta } from "./components/Business";
import PlatformApp from "./platform/PlatformApp";
import ClientPortal from "./platform/ClientPortal";
import OnboardingWizard from "./platform/OnboardingWizard";
import WidgetPreview from "./platform/WidgetPreview";
import { useSmoothScroll } from "./anim/motion";

function usePathname() {
  const [path, setPath] = useState(() => window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return path;
}

export default function App() {
  const pathname = usePathname();
  const [bookOpen, setBookOpen] = useState(false);
  const openBook = () => setBookOpen(true);

  // Lenis smooth scroll + GSAP ticker only on the marketing site
  useSmoothScroll(pathname === "/");

  if (pathname === "/onboard") {
    return <OnboardingWizard publicMode />;
  }

  const portalMatch = pathname.match(/^\/portal\/([^/]+)\/?$/);
  if (portalMatch) {
    return <ClientPortal slug={decodeURIComponent(portalMatch[1])} />;
  }

  const widgetMatch = pathname.match(/^\/widget-preview\/([^/]+)\/?$/);
  if (widgetMatch) {
    return <WidgetPreview slug={decodeURIComponent(widgetMatch[1])} />;
  }

  if (pathname === "/app" || pathname.startsWith("/app/")) {
    const slug = pathname.replace(/^\/app\/?/, "").split("/")[0] || undefined;
    return <PlatformApp activeSlug={slug ? decodeURIComponent(slug) : undefined} />;
  }

  return (
    <div className="min-h-screen overflow-x-clip">
      <Nav onBook={openBook} />
      <main>
        <Hero onBook={openBook} />
        <Industries />
        <Pillars />
        <Console />
        <HowItWorks />
        <Scenarios />
        <Compliance />
        <Pricing onBook={openBook} />
        <Hosting />
        <Faq />
        <Cta onBook={openBook} />
      </main>
      <Footer onBook={openBook} />
      <DemoModal open={bookOpen} onClose={() => setBookOpen(false)} />
    </div>
  );
}
