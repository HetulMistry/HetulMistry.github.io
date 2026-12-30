import { memo, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, Mail } from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { SectionEmblem } from "@/components/3d/css/SectionEmblem";
import { Section3DAnchor } from "@/components/ui/section-3d-anchor";
import { SiteFooter } from "@/components/SiteFooter";
import { findEgg } from "@/lib/eggs";
import { portfolioData } from "@/data/portfolioData";

const Contact = memo(function Contact({
  embedded = false,
  asSection = true,
  heading: Heading = "h2",
}: {
  embedded?: boolean;
  asSection?: boolean;
  /** "h1" when the section is a page of its own. */
  heading?: "h1" | "h2";
}) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const copies = useRef(0);

  const socials = useMemo(
    () => [
      {
        label: "Email",
        detail: "Open your mail app",
        icon: <Mail size={18} strokeWidth={1.5} />,
        href: `mailto:${portfolioData.personal.email}`,
      },
      {
        label: "GitHub",
        detail: `@${portfolioData.personal.githubUsername}`,
        icon: <FaGithub size={18} />,
        href: portfolioData.personal.githubProfileUrl,
      },
      {
        label: "LinkedIn",
        detail: portfolioData.personal.linkedinHandle,
        icon: <FaLinkedin size={18} />,
        href: portfolioData.personal.linkedinUrl,
      },
    ],
    [],
  );

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(portfolioData.personal.email);
      setCopiedEmail(true);
      copies.current += 1;
      if (copies.current === 3) findEgg("mail");
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const { contact, personal } = portfolioData;

  const inner = (
    <div className={embedded ? "p-6" : "mx-auto max-w-7xl px-6"}>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className={embedded ? "" : "section-heading mb-0!"}>
          <span className="section-kicker">// {contact.title}</span>
          <Heading
            className={
              embedded
                ? "font-display text-2xl font-semibold leading-tight text-white sm:text-3xl"
                : undefined
            }
          >
            {contact.heading}
          </Heading>
          <p
            className={
              embedded
                ? "mt-3 max-w-xl text-sm leading-6 text-slate-400"
                : undefined
            }
          >
            {contact.description}
          </p>
        </div>

        {!embedded && (
          <>
            <SectionEmblem section="contact" label="Relay" />
            <Section3DAnchor
              section="contact"
              domId="contact-3d-anchor"
              label="Relay"
              className="h-44 w-48 shrink-0"
            />
          </>
        )}
      </div>

      {/* The address is the biggest thing here because writing to it is the point. */}
      <div
        className={`surface-card overflow-hidden rounded-2xl ${embedded ? "mt-6" : "mt-14"}`}
      >
        <button
          type="button"
          onClick={handleCopyEmail}
          className={`group flex w-full flex-col items-start gap-5 text-left transition-colors hover:bg-white/3 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-(--mark) ${
            embedded ? "p-5" : "p-6 sm:p-10 lg:p-14"
          }`}
        >
          <span
            className={`flex items-center gap-2 font-mono text-sm ${copiedEmail ? "text-emerald-400" : "text-slate-400"}`}
          >
            {copiedEmail ? (
              <Check size={16} strokeWidth={1.5} aria-hidden />
            ) : (
              <Copy size={16} strokeWidth={1.5} aria-hidden />
            )}
            <span aria-live="polite">
              {copiedEmail ? "Copied" : "Copy"}
              <span className="sr-only"> {personal.email}</span>
            </span>
          </span>
          <span
            aria-hidden="true"
            className={`max-w-full font-display font-medium leading-none tracking-[-0.045em] text-white transition-colors group-hover:text-(--ink-accent) ${
              embedded
                ? "break-all text-2xl"
                : "text-[clamp(1rem,5.4vw,6.25rem)]"
            }`}
          >
            {personal.email}
          </span>
        </button>

        <div className="grid divide-y divide-white/10 border-t border-white/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {socials.map((social) => (
            <a
              key={social.label}
              href={social.href}
              target={social.label === "Email" ? undefined : "_blank"}
              rel={social.label === "Email" ? undefined : "me noreferrer"}
              className="flex min-h-16 items-center gap-3 px-6 py-5 text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
            >
              {social.icon}
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{social.label}</span>
                <span className="block truncate font-mono text-xs text-slate-400">
                  {social.detail}
                </span>
              </span>
              <ArrowUpRight size={18} strokeWidth={1.5} aria-hidden />
            </a>
          ))}
        </div>
      </div>
    </div>
  );

  if (embedded) return inner;

  const content = (
    <>
      {asSection ? (
        <section id="contact" className="section-shell">
          {inner}
        </section>
      ) : (
        inner
      )}
      <SiteFooter />
    </>
  );

  return content;
});

export default Contact;
