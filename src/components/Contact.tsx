import { memo, useMemo, useState } from "react";
import { m } from "framer-motion";
import { ArrowUpRight, Check, Copy, Mail } from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { MotionProvider } from "@/lib/motion";
import { SectionEmblem } from "@/components/3d/css/SectionEmblem";
import { Section3DAnchor } from "@/components/ui/section-3d-anchor";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { portfolioData } from "@/data/portfolioData";

const Contact = memo(function Contact({
  embedded = false,
  asSection = true,
}: {
  embedded?: boolean;
  asSection?: boolean;
}) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const socials = useMemo(
    () => [
      {
        label: "Email",
        detail: portfolioData.personal.email,
        icon: <Mail size={19} className="text-sky-400" />,
        href: `mailto:${portfolioData.personal.email}`,
        spotlight: "rgba(56, 189, 248, 0.14)",
      },
      {
        label: "GitHub",
        detail: `@${portfolioData.personal.githubUsername}`,
        icon: <FaGithub size={19} className="text-white" />,
        href: portfolioData.personal.githubProfileUrl,
        spotlight: "rgba(255, 255, 255, 0.1)",
      },
      {
        label: "LinkedIn",
        detail: portfolioData.personal.linkedinHandle,
        icon: <FaLinkedin size={19} className="text-sky-300" />,
        href: portfolioData.personal.linkedinUrl,
        spotlight: "rgba(56, 189, 248, 0.14)",
      },
    ],
    [],
  );

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(portfolioData.personal.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const inner = (
    <div className={embedded ? "p-6" : "mx-auto max-w-7xl px-6"}>
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className={`relative grid gap-8 ${
          embedded
            ? "lg:grid-cols-[0.9fr_1.1fr] lg:items-center"
            : "border-y border-white/10 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:items-center"
        }`}
      >
        <div className="relative flex flex-col items-stretch gap-6 lg:flex-row lg:items-center">
          <div>
            <span className="section-kicker">
              // {portfolioData.contact.title}
            </span>
            <h2 className="mt-2 max-w-2xl font-display text-2xl font-semibold leading-tight text-white sm:text-3xl">
              {portfolioData.contact.heading}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400 sm:text-base sm:leading-7">
              {portfolioData.contact.description}
            </p>
            <button
              type="button"
              onClick={handleCopyEmail}
              className="mt-5 inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/4 px-3.5 py-2 font-mono text-xs text-slate-300 transition hover:border-sky-400/35 hover:text-white"
            >
              {copiedEmail ? (
                <>
                  <Check size={13} className="text-emerald-400" />
                  <span className="text-emerald-300">
                    Copied {portfolioData.personal.email}
                  </span>
                </>
              ) : (
                <>
                  <Copy size={13} className="text-sky-400" />
                  <span>Copy {portfolioData.personal.email}</span>
                </>
              )}
            </button>
          </div>

          {!embedded && (
            <>
              <SectionEmblem
                section="contact"
                label="// DEPLOYMENT RELAY"
                caption="Signals routed from you to my inbox."
              />
              <Section3DAnchor
                section="contact"
                domId="contact-3d-anchor"
                label="// DEPLOYMENT RELAY"
                className="h-44 w-48 shrink-0 xl:flex"
              />
            </>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {socials.map((social) => (
            <a
              key={social.label}
              href={social.href}
              target={social.label === "Email" ? undefined : "_blank"}
              rel={social.label === "Email" ? undefined : "noreferrer"}
              className="block"
            >
              <SpotlightCard
                spotlightColor={social.spotlight}
                className="group h-full rounded-lg p-5 text-slate-300 hover:-translate-y-0.5 hover:border-sky-400/35 hover:text-white"
              >
                <div className="flex items-center justify-between">
                  {social.icon}
                  <ArrowUpRight
                    size={16}
                    className="text-slate-500 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-sky-300"
                  />
                </div>
                <span className="mt-5 block font-semibold text-white">
                  {social.label}
                </span>
                <span className="mt-0.5 block truncate font-mono text-[11px] text-slate-500">
                  {social.detail}
                </span>
              </SpotlightCard>
            </a>
          ))}
        </div>
      </m.div>
    </div>
  );

  if (embedded) return <MotionProvider>{inner}</MotionProvider>;

  const content = (
    <MotionProvider>
      {asSection ? (
        <section id="contact" className="section-shell">
          {inner}
        </section>
      ) : (
        inner
      )}
      <footer className="px-6 py-9">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 text-sm text-slate-500 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {portfolioData.personal.name}. Built
            with {portfolioData.footer.builtWith}.
          </p>
          <a
            href={portfolioData.personal.website}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 font-mono text-xs transition hover:text-slate-300"
          >
            {portfolioData.personal.website.replace("https://", "")}
            <ArrowUpRight size={14} />
          </a>
        </div>
      </footer>
    </MotionProvider>
  );

  return content;
});

export default Contact;
