import { useState, type ReactNode } from "react";
import {
  Braces,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Database,
  Download,
  FolderPlus,
  GitBranch,
  LayoutTemplate,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import {
  ARCHITECTURE_LAYERS,
  SKILL_ICON_NAMES,
  validatePortfolioContent,
  type ArchitectureLayer,
  type PortfolioContent,
  type Project,
  type ProjectCategory,
  type ProjectStatus,
  type SkillCategory,
  type SkillIconName,
} from "@/data/portfolioSchema";
import { moveArrayItem } from "@/lib/utils";
import {
  ConsoleInput,
  ConsoleTextarea,
  FieldRow,
  ReorderButtons,
  SectionCard,
  StringListEditor,
} from "@/components/console/ConsoleFieldPrimitives";

const ICON_OPTIONS: Record<SkillIconName, { label: string; icon: ReactNode }> = {
  LayoutTemplate: { label: "Web / UI", icon: <LayoutTemplate size={14} /> },
  Database: { label: "Backend / DB", icon: <Database size={14} /> },
  Braces: { label: "Languages / AI", icon: <Braces size={14} /> },
  GitBranch: { label: "Tools / DevOps", icon: <GitBranch size={14} /> },
};

const COLOR_PRESETS = [
  "#38bdf8",
  "#34d399",
  "#a78bfa",
  "#f59e0b",
  "#f43f5e",
  "#fb923c",
];

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item"
  );
}

interface EditorProps {
  draft: PortfolioContent;
  onChange: (next: PortfolioContent) => void;
}

export function PersonalEditor({ draft, onChange }: EditorProps) {
  const { personal, footer } = draft;
  const totalProjects = draft.projectsSection.categories.reduce(
    (sum, cat) => sum + cat.projects.length,
    0,
  );
  const liveApps = draft.projectsSection.categories.reduce(
    (sum, cat) => sum + cat.projects.filter((p) => p.status === "live").length,
    0,
  );

  const updatePersonal = (patch: Partial<PortfolioContent["personal"]>) => {
    onChange({
      ...draft,
      personal: { ...personal, ...patch },
    });
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Personal Information"
        description="Shown in the navbar, hero header, about cards, IDE terminal, and site footer."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldRow label="Full Name" htmlFor="p-name">
            <ConsoleInput
              id="p-name"
              value={personal.name}
              onChange={(e) => updatePersonal({ name: e.target.value })}
            />
          </FieldRow>
          <FieldRow label="Role / Title" htmlFor="p-title">
            <ConsoleInput
              id="p-title"
              value={personal.title}
              onChange={(e) => updatePersonal({ title: e.target.value })}
            />
          </FieldRow>
          <FieldRow
            label="Availability Badge"
            hint="About profile card"
            htmlFor="p-status"
          >
            <ConsoleInput
              id="p-status"
              value={personal.availabilityStatus}
              onChange={(e) =>
                updatePersonal({ availabilityStatus: e.target.value })
              }
            />
          </FieldRow>
          <FieldRow
            label="Primary Stack Summary"
            hint="environment.config.ts card"
            htmlFor="p-stack-label"
          >
            <ConsoleInput
              id="p-stack-label"
              value={personal.primaryStackLabel}
              onChange={(e) =>
                updatePersonal({ primaryStackLabel: e.target.value })
              }
            />
          </FieldRow>
          <FieldRow label="Full Location" htmlFor="p-loc">
            <ConsoleInput
              id="p-loc"
              value={personal.location}
              onChange={(e) => updatePersonal({ location: e.target.value })}
            />
          </FieldRow>
          <FieldRow label="Short Location" htmlFor="p-short-loc">
            <ConsoleInput
              id="p-short-loc"
              value={personal.shortLocation}
              onChange={(e) =>
                updatePersonal({ shortLocation: e.target.value })
              }
            />
          </FieldRow>
        </div>

        <FieldRow label="Focus Bio" htmlFor="p-focus" className="mt-4">
          <ConsoleTextarea
            id="p-focus"
            value={personal.focus}
            onChange={(e) => updatePersonal({ focus: e.target.value })}
          />
        </FieldRow>
      </SectionCard>

      <SectionCard
        title="Socials, Domain & Telemetry"
        description="Powers contact links, GitHub contribution graph, and commit telemetry."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldRow label="Email Address" htmlFor="p-email">
            <ConsoleInput
              id="p-email"
              type="email"
              value={personal.email}
              onChange={(e) => updatePersonal({ email: e.target.value })}
            />
          </FieldRow>
          <FieldRow label="Website URL" htmlFor="p-website">
            <ConsoleInput
              id="p-website"
              type="url"
              value={personal.website}
              onChange={(e) => updatePersonal({ website: e.target.value })}
            />
          </FieldRow>
          <FieldRow label="GitHub Username" htmlFor="p-gh-user">
            <ConsoleInput
              id="p-gh-user"
              value={personal.githubUsername}
              onChange={(e) =>
                updatePersonal({ githubUsername: e.target.value })
              }
            />
          </FieldRow>
          <FieldRow label="GitHub Profile URL" htmlFor="p-gh-url">
            <ConsoleInput
              id="p-gh-url"
              type="url"
              value={personal.githubProfileUrl}
              onChange={(e) =>
                updatePersonal({ githubProfileUrl: e.target.value })
              }
            />
          </FieldRow>
          <FieldRow label="LinkedIn URL" htmlFor="p-li-url">
            <ConsoleInput
              id="p-li-url"
              type="url"
              value={personal.linkedinUrl}
              onChange={(e) => updatePersonal({ linkedinUrl: e.target.value })}
            />
          </FieldRow>
          <FieldRow label="LinkedIn Handle Label" htmlFor="p-li-handle">
            <ConsoleInput
              id="p-li-handle"
              value={personal.linkedinHandle}
              onChange={(e) =>
                updatePersonal({ linkedinHandle: e.target.value })
              }
            />
          </FieldRow>
          <FieldRow
            label="Public Repositories Count"
            hint="Displayed in About stats"
            htmlFor="p-repos"
          >
            <ConsoleInput
              id="p-repos"
              type="number"
              min={0}
              value={personal.experience.repositories}
              onChange={(e) =>
                updatePersonal({
                  experience: {
                    repositories: Math.max(0, Number(e.target.value) || 0),
                  },
                })
              }
            />
          </FieldRow>
          <FieldRow label="Footer Built-With Text" htmlFor="p-footer">
            <ConsoleInput
              id="p-footer"
              value={footer.builtWith}
              onChange={(e) =>
                onChange({ ...draft, footer: { builtWith: e.target.value } })
              }
            />
          </FieldRow>
        </div>

        <div className="mt-4 flex flex-wrap gap-3 rounded-lg border border-(--key-line) bg-(--sheet-raised) px-4 py-3 font-mono text-xs text-slate-400">
          <span>
            Auto-calculated from Projects:{" "}
            <strong className="text-white">{totalProjects}</strong> total
          </span>
          <span className="text-slate-400">·</span>
          <span>
            <strong className="text-emerald-300">{liveApps}</strong> live
            deployments
          </span>
        </div>
      </SectionCard>
    </div>
  );
}

export function HeroEditor({ draft, onChange }: EditorProps) {
  const { hero } = draft;

  const updateHero = (patch: Partial<PortfolioContent["hero"]>) => {
    onChange({ ...draft, hero: { ...hero, ...patch } });
  };

  const addFocusArea = () => {
    const nextNum = String(hero.focusAreas.length + 1).padStart(2, "0");
    updateHero({
      focusAreas: [
        ...hero.focusAreas,
        {
          kicker: `${nextNum} / Focus`,
          title: "New Focus Area",
          desc: "Short summary of what you build in this area.",
        },
      ],
    });
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Headline, Badge & Call-to-Actions"
        description="First screen visitors see above the 3D Spatial IDE."
      >
        <div className="space-y-4">
          <FieldRow label="Top Status Badge" htmlFor="h-badge">
            <ConsoleInput
              id="h-badge"
              value={hero.statusBadge}
              onChange={(e) => updateHero({ statusBadge: e.target.value })}
            />
          </FieldRow>
          <FieldRow label="Hero Tagline" htmlFor="h-tagline">
            <ConsoleTextarea
              id="h-tagline"
              value={hero.tagline}
              onChange={(e) => updateHero({ tagline: e.target.value })}
            />
          </FieldRow>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-3 rounded-lg border border-(--key-line) bg-(--sheet-raised) p-3.5">
              <span className="block text-sm font-medium text-slate-300">
                Primary CTA Button
              </span>
              <FieldRow label="Button Label" htmlFor="h-cta1-text">
                <ConsoleInput
                  id="h-cta1-text"
                  value={hero.cta.primary.text}
                  onChange={(e) =>
                    updateHero({
                      cta: {
                        ...hero.cta,
                        primary: { ...hero.cta.primary, text: e.target.value },
                      },
                    })
                  }
                />
              </FieldRow>
              <FieldRow label="Target Link" htmlFor="h-cta1-link">
                <ConsoleInput
                  id="h-cta1-link"
                  value={hero.cta.primary.link}
                  onChange={(e) =>
                    updateHero({
                      cta: {
                        ...hero.cta,
                        primary: { ...hero.cta.primary, link: e.target.value },
                      },
                    })
                  }
                  className="font-mono text-xs"
                />
              </FieldRow>
            </div>

            <div className="space-y-3 rounded-lg border border-(--key-line) bg-(--sheet-raised) p-3.5">
              <span className="block text-sm font-medium text-slate-400">
                Secondary CTA Button
              </span>
              <FieldRow label="Button Label" htmlFor="h-cta2-text">
                <ConsoleInput
                  id="h-cta2-text"
                  value={hero.cta.secondary.text}
                  onChange={(e) =>
                    updateHero({
                      cta: {
                        ...hero.cta,
                        secondary: {
                          ...hero.cta.secondary,
                          text: e.target.value,
                        },
                      },
                    })
                  }
                />
              </FieldRow>
              <FieldRow label="Target Link" htmlFor="h-cta2-link">
                <ConsoleInput
                  id="h-cta2-link"
                  value={hero.cta.secondary.link}
                  onChange={(e) =>
                    updateHero({
                      cta: {
                        ...hero.cta,
                        secondary: {
                          ...hero.cta.secondary,
                          link: e.target.value,
                        },
                      },
                    })
                  }
                  className="font-mono text-xs"
                />
              </FieldRow>
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Focus Area Cards"
        description="Spotlight cards rendered below the hero buttons."
        actions={
          <button
            type="button"
            onClick={addFocusArea}
            className="key h-9 px-3 text-sm font-medium"
          >
            <Plus size={13} />
            Add Card
          </button>
        }
      >
        <div className="space-y-4">
          {hero.focusAreas.map((area, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-(--key-line) bg-(--sheet-raised) p-4"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-sky-400">
                  Card {idx + 1}
                </span>
                <div className="flex items-center gap-1">
                  <ReorderButtons
                    index={idx}
                    total={hero.focusAreas.length}
                    onMoveUp={() =>
                      updateHero({
                        focusAreas: moveArrayItem(hero.focusAreas, idx, idx - 1),
                      })
                    }
                    onMoveDown={() =>
                      updateHero({
                        focusAreas: moveArrayItem(hero.focusAreas, idx, idx + 1),
                      })
                    }
                    labelPrefix="card"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateHero({
                        focusAreas: hero.focusAreas.filter((_, i) => i !== idx),
                      })
                    }
                    disabled={hero.focusAreas.length <= 1}
                    title="Delete focus card"
                    className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:pointer-events-none disabled:opacity-30"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <FieldRow label="Kicker">
                  <ConsoleInput
                    value={area.kicker}
                    onChange={(e) => {
                      const next = [...hero.focusAreas];
                      next[idx] = { ...area, kicker: e.target.value };
                      updateHero({ focusAreas: next });
                    }}
                    className="font-mono text-xs"
                  />
                </FieldRow>
                <FieldRow label="Title">
                  <ConsoleInput
                    value={area.title}
                    onChange={(e) => {
                      const next = [...hero.focusAreas];
                      next[idx] = { ...area, title: e.target.value };
                      updateHero({ focusAreas: next });
                    }}
                  />
                </FieldRow>
              </div>
              <FieldRow label="Description" className="mt-3">
                <ConsoleTextarea
                  value={area.desc}
                  onChange={(e) => {
                    const next = [...hero.focusAreas];
                    next[idx] = { ...area, desc: e.target.value };
                    updateHero({ focusAreas: next });
                  }}
                />
              </FieldRow>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

export function AboutEditor({ draft, onChange }: EditorProps) {
  const { about } = draft;

  const updateAbout = (patch: Partial<PortfolioContent["about"]>) => {
    onChange({ ...draft, about: { ...about, ...patch } });
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Section Header & Bio"
        description="Top heading and summary for the Developer Profile section."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldRow label="Section Kicker" htmlFor="a-kicker">
            <ConsoleInput
              id="a-kicker"
              value={about.kicker}
              onChange={(e) => updateAbout({ kicker: e.target.value })}
            />
          </FieldRow>
          <FieldRow label="Section Heading" htmlFor="a-heading">
            <ConsoleInput
              id="a-heading"
              value={about.heading}
              onChange={(e) => updateAbout({ heading: e.target.value })}
            />
          </FieldRow>
        </div>
        <FieldRow label="Section Description" htmlFor="a-desc" className="mt-4">
          <ConsoleTextarea
            id="a-desc"
            value={about.description}
            onChange={(e) => updateAbout({ description: e.target.value })}
          />
        </FieldRow>
      </SectionCard>

      <SectionCard
        title="Expertise, Interests & Learning"
        description="Interactive JSON rows rendered inside the profile inspector."
      >
        <div className="space-y-6">
          <FieldRow label="Expertise">
            <StringListEditor
              variant="rows"
              items={about.expertise}
              onChange={(expertise) => updateAbout({ expertise })}
              placeholder="e.g. React, Next.js & React Native"
            />
          </FieldRow>
          <FieldRow label="Current Interests">
            <StringListEditor
              variant="rows"
              items={about.currentInterests}
              onChange={(currentInterests) => updateAbout({ currentInterests })}
              placeholder="e.g. Applied AI/ML & data science"
            />
          </FieldRow>
          <FieldRow label="Currently Learning">
            <StringListEditor
              variant="rows"
              items={about.learning}
              onChange={(learning) => updateAbout({ learning })}
              placeholder="e.g. Distributed backend systems"
            />
          </FieldRow>
        </div>
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Education">
          <div className="space-y-3.5">
            <FieldRow label="Full Degree" htmlFor="a-edu-deg">
              <ConsoleInput
                id="a-edu-deg"
                value={about.education.degree}
                onChange={(e) =>
                  updateAbout({
                    education: { ...about.education, degree: e.target.value },
                  })
                }
              />
            </FieldRow>
            <FieldRow
              label="Short Badge Label"
              hint="Shown in stats grid"
              htmlFor="a-edu-short"
            >
              <ConsoleInput
                id="a-edu-short"
                value={about.education.shortLabel}
                onChange={(e) =>
                  updateAbout({
                    education: {
                      ...about.education,
                      shortLabel: e.target.value,
                    },
                  })
                }
              />
            </FieldRow>
            <FieldRow label="Institution" htmlFor="a-edu-inst">
              <ConsoleInput
                id="a-edu-inst"
                value={about.education.institution}
                onChange={(e) =>
                  updateAbout({
                    education: {
                      ...about.education,
                      institution: e.target.value,
                    },
                  })
                }
              />
            </FieldRow>
            <FieldRow label="Started" htmlFor="a-edu-start">
              <ConsoleInput
                id="a-edu-start"
                value={about.education.start}
                onChange={(e) =>
                  updateAbout({
                    education: { ...about.education, start: e.target.value },
                  })
                }
              />
            </FieldRow>
            <FieldRow label="Grade" htmlFor="a-edu-grade">
              <ConsoleInput
                id="a-edu-grade"
                value={about.education.grade}
                onChange={(e) =>
                  updateAbout({
                    education: { ...about.education, grade: e.target.value },
                  })
                }
              />
            </FieldRow>
            <FieldRow label="Focus" htmlFor="a-edu-focus">
              <ConsoleInput
                id="a-edu-focus"
                value={about.education.focus}
                onChange={(e) =>
                  updateAbout({
                    education: { ...about.education, focus: e.target.value },
                  })
                }
              />
            </FieldRow>
          </div>
        </SectionCard>

        <SectionCard title="Current Role">
          <div className="space-y-3.5">
            <FieldRow label="Role" htmlFor="a-job-role">
              <ConsoleInput
                id="a-job-role"
                value={about.work.role}
                onChange={(e) =>
                  updateAbout({
                    work: { ...about.work, role: e.target.value },
                  })
                }
              />
            </FieldRow>
            <FieldRow label="Company" htmlFor="a-job-company">
              <ConsoleInput
                id="a-job-company"
                value={about.work.company}
                onChange={(e) =>
                  updateAbout({
                    work: { ...about.work, company: e.target.value },
                  })
                }
              />
            </FieldRow>
            <FieldRow label="Started" htmlFor="a-job-start">
              <ConsoleInput
                id="a-job-start"
                value={about.work.start}
                onChange={(e) =>
                  updateAbout({
                    work: { ...about.work, start: e.target.value },
                  })
                }
              />
            </FieldRow>
            <FieldRow label="Location" htmlFor="a-job-loc">
              <ConsoleInput
                id="a-job-loc"
                value={about.work.location}
                onChange={(e) =>
                  updateAbout({
                    work: { ...about.work, location: e.target.value },
                  })
                }
              />
            </FieldRow>
          </div>
        </SectionCard>

        <SectionCard title="Work Style">
          <div className="space-y-3.5">
            <FieldRow label="Approach" htmlFor="a-ws-app">
              <ConsoleInput
                id="a-ws-app"
                value={about.workStyle.approach}
                onChange={(e) =>
                  updateAbout({
                    workStyle: { ...about.workStyle, approach: e.target.value },
                  })
                }
              />
            </FieldRow>
            <FieldRow label="Philosophy" htmlFor="a-ws-phil">
              <ConsoleInput
                id="a-ws-phil"
                value={about.workStyle.philosophy}
                onChange={(e) =>
                  updateAbout({
                    workStyle: {
                      ...about.workStyle,
                      philosophy: e.target.value,
                    },
                  })
                }
              />
            </FieldRow>
            <FieldRow label="Core Values">
              <StringListEditor
                variant="chips"
                items={about.workStyle.values}
                onChange={(values) =>
                  updateAbout({
                    workStyle: { ...about.workStyle, values },
                  })
                }
                placeholder="Add value and press Enter..."
              />
            </FieldRow>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

export function SkillsEditor({ draft, onChange }: EditorProps) {
  const { skillsSection } = draft;

  const updateSkillsSection = (
    patch: Partial<PortfolioContent["skillsSection"]>,
  ) => {
    onChange({ ...draft, skillsSection: { ...skillsSection, ...patch } });
  };

  const addCategory = () => {
    const newCat: SkillCategory = {
      title: "New Skill Group",
      iconName: "LayoutTemplate",
      description: "Describe the tools and technologies in this category.",
      skills: ["TypeScript"],
      accentColor: "#38bdf8",
    };
    updateSkillsSection({ categories: [...skillsSection.categories, newCat] });
  };

  const updateCategory = (index: number, patch: Partial<SkillCategory>) => {
    const next = [...skillsSection.categories];
    next[index] = { ...next[index], ...patch };
    updateSkillsSection({ categories: next });
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Section Header"
        description="Controls the heading and copy for skills.ts and the Skills section."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldRow label="Kicker Title" htmlFor="s-title">
            <ConsoleInput
              id="s-title"
              value={skillsSection.title}
              onChange={(e) => updateSkillsSection({ title: e.target.value })}
            />
          </FieldRow>
          <FieldRow label="Subtitle" htmlFor="s-sub">
            <ConsoleInput
              id="s-sub"
              value={skillsSection.subtitle}
              onChange={(e) => updateSkillsSection({ subtitle: e.target.value })}
            />
          </FieldRow>
        </div>
        <FieldRow label="Description" htmlFor="s-desc" className="mt-4">
          <ConsoleTextarea
            id="s-desc"
            value={skillsSection.description}
            onChange={(e) =>
              updateSkillsSection({ description: e.target.value })
            }
          />
        </FieldRow>
      </SectionCard>

      <SectionCard
        title="Skill Cards"
        description="Manage skill categories, icons, accent colors, and technology chips."
        actions={
          <button
            type="button"
            onClick={addCategory}
            className="key h-9 px-3 text-sm font-medium"
          >
            <Plus size={13} />
            Add Category
          </button>
        }
      >
        <div className="space-y-4">
          {skillsSection.categories.map((cat, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-(--key-line) bg-(--sheet-raised) p-4"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/6 pb-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded border border-white/12 bg-white/5"
                    style={{ color: cat.accentColor }}
                  >
                    {ICON_OPTIONS[cat.iconName].icon}
                  </span>
                  <span className="font-display text-base font-medium text-white">
                    {cat.title || `Category ${idx + 1}`}
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    ({cat.skills.length} skills)
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <ReorderButtons
                    index={idx}
                    total={skillsSection.categories.length}
                    onMoveUp={() =>
                      updateSkillsSection({
                        categories: moveArrayItem(
                          skillsSection.categories,
                          idx,
                          idx - 1,
                        ),
                      })
                    }
                    onMoveDown={() =>
                      updateSkillsSection({
                        categories: moveArrayItem(
                          skillsSection.categories,
                          idx,
                          idx + 1,
                        ),
                      })
                    }
                    labelPrefix="category"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateSkillsSection({
                        categories: skillsSection.categories.filter(
                          (_, i) => i !== idx,
                        ),
                      })
                    }
                    disabled={skillsSection.categories.length <= 1}
                    title="Delete skill category"
                    className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:pointer-events-none disabled:opacity-30"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FieldRow label="Category Title">
                  <ConsoleInput
                    value={cat.title}
                    onChange={(e) =>
                      updateCategory(idx, { title: e.target.value })
                    }
                  />
                </FieldRow>

                <FieldRow label="Icon & Accent Color">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 rounded-lg border border-(--key-line) bg-(--well) p-1">
                      {SKILL_ICON_NAMES.map((iconName) => {
                        const active = cat.iconName === iconName;
                        return (
                          <button
                            key={iconName}
                            type="button"
                            onClick={() => updateCategory(idx, { iconName })}
                            title={ICON_OPTIONS[iconName].label}
                            className={`rounded p-1.5 transition ${
                              active
                                ? "bg-sky-400/20 text-sky-300"
                                : "text-slate-400 hover:bg-white/6 hover:text-white"
                            }`}
                          >
                            {ICON_OPTIONS[iconName].icon}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {COLOR_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            updateCategory(idx, { accentColor: preset })
                          }
                          aria-label={`Select color ${preset}`}
                          className={`h-5 w-5 rounded-full border transition ${
                            cat.accentColor.toLowerCase() === preset
                              ? "scale-110 border-white"
                              : "border-white/20 opacity-75 hover:opacity-100"
                          }`}
                          style={{ backgroundColor: preset }}
                        />
                      ))}
                      <ConsoleInput
                        value={cat.accentColor}
                        onChange={(e) =>
                          updateCategory(idx, { accentColor: e.target.value })
                        }
                        className="h-9 w-24 px-2 font-mono text-xs"
                      />
                    </div>
                  </div>
                </FieldRow>
              </div>

              <FieldRow label="Description" className="mt-3">
                <ConsoleTextarea
                  value={cat.description}
                  onChange={(e) =>
                    updateCategory(idx, { description: e.target.value })
                  }
                />
              </FieldRow>

              <FieldRow label="Skills" className="mt-3">
                <StringListEditor
                  variant="chips"
                  items={cat.skills}
                  onChange={(skills) => updateCategory(idx, { skills })}
                  placeholder="Add technology and press Enter..."
                />
              </FieldRow>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

export function ProjectsEditor({ draft, onChange }: EditorProps) {
  const { projectsSection } = draft;
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const firstId = projectsSection.categories[0]?.projects[0]?.id;
    return firstId ? { [firstId]: true } : {};
  });
  const [newFolderName, setNewFolderName] = useState("");

  const updateProjectsSection = (
    patch: Partial<PortfolioContent["projectsSection"]>,
  ) => {
    onChange({ ...draft, projectsSection: { ...projectsSection, ...patch } });
  };

  const toggleProjectExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const updateCategory = (
    catIdx: number,
    updater: (cat: ProjectCategory) => ProjectCategory,
  ) => {
    const next = [...projectsSection.categories];
    next[catIdx] = updater(next[catIdx]);
    updateProjectsSection({ categories: next });
  };

  const addCategoryFolder = () => {
    const label = newFolderName.trim() || "experiments";
    const baseId = slugify(label);
    const existingIds = new Set(projectsSection.categories.map((c) => c.id));
    let id = baseId;
    let counter = 2;
    while (existingIds.has(id)) {
      id = `${baseId}-${counter++}`;
    }
    updateProjectsSection({
      categories: [...projectsSection.categories, { id, label, projects: [] }],
    });
    setNewFolderName("");
  };

  const addProjectToCategory = (catIdx: number) => {
    const allIds = new Set(
      projectsSection.categories.flatMap((c) => c.projects.map((p) => p.id)),
    );
    let idx = 1;
    let id = "new-project";
    while (allIds.has(id)) {
      id = `new-project-${++idx}`;
    }
    const newProject: Project = {
      id,
      title: "New Project",
      filename: `${id}.tsx`,
      tagline: "Tech · Stack · Highlights",
      description: "Describe what the project does and how it is engineered.",
      stack: ["TypeScript", "React"],
      status: "working",
    };
    updateCategory(catIdx, (cat) => ({
      ...cat,
      projects: [...cat.projects, newProject],
    }));
    setExpandedIds((prev) => ({ ...prev, [id]: true }));
  };

  const moveProjectToCategory = (
    fromCatIdx: number,
    projIdx: number,
    toCatIdx: number,
  ) => {
    if (fromCatIdx === toCatIdx) return;
    const nextCategories = projectsSection.categories.map((cat) => ({
      ...cat,
      projects: [...cat.projects],
    }));
    const [moved] = nextCategories[fromCatIdx].projects.splice(projIdx, 1);
    if (!moved) return;
    nextCategories[toCatIdx].projects.push(moved);
    updateProjectsSection({ categories: nextCategories });
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Projects Section Header"
        description="Controls the IDE showcase header and repository button copy."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldRow label="Kicker Title" htmlFor="pr-title">
            <ConsoleInput
              id="pr-title"
              value={projectsSection.title}
              onChange={(e) =>
                updateProjectsSection({ title: e.target.value })
              }
            />
          </FieldRow>
          <FieldRow label="Subtitle" htmlFor="pr-sub">
            <ConsoleInput
              id="pr-sub"
              value={projectsSection.subtitle}
              onChange={(e) =>
                updateProjectsSection({ subtitle: e.target.value })
              }
            />
          </FieldRow>
          <FieldRow
            label="View All Repos Button Text"
            htmlFor="pr-viewall"
            className="sm:col-span-2"
          >
            <ConsoleInput
              id="pr-viewall"
              value={projectsSection.viewAllReposText}
              onChange={(e) =>
                updateProjectsSection({ viewAllReposText: e.target.value })
              }
            />
          </FieldRow>
        </div>
        <FieldRow label="Description" htmlFor="pr-desc" className="mt-4">
          <ConsoleTextarea
            id="pr-desc"
            value={projectsSection.description}
            onChange={(e) =>
              updateProjectsSection({ description: e.target.value })
            }
          />
        </FieldRow>
      </SectionCard>

      <SectionCard
        title="Project Folders & Entries"
        description="Each folder maps to a directory under src/projects/ in the portfolio IDE. GitHub repo URLs also sync with live commit telemetry."
        actions={
          <div className="flex items-center gap-2">
            <ConsoleInput
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCategoryFolder();
                }
              }}
              placeholder="New folder name..."
              className="h-9 w-36 font-mono text-xs"
            />
            <button
              type="button"
              onClick={addCategoryFolder}
              className="key h-9 px-3 text-sm font-medium"
            >
              <FolderPlus size={13} />
              Add Folder
            </button>
          </div>
        }
      >
        <div className="space-y-5">
          {projectsSection.categories.map((cat, catIdx) => (
            <div
              key={catIdx}
              className="rounded-xl border border-(--key-line) bg-(--sheet-raised) p-4"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-sky-400">
                    projects/
                  </span>
                  <ConsoleInput
                    value={cat.label}
                    onChange={(e) =>
                      updateCategory(catIdx, (c) => ({
                        ...c,
                        label: e.target.value,
                      }))
                    }
                    aria-label="Folder label"
                    className="h-9 w-36 px-2 font-mono text-xs"
                  />
                  <ConsoleInput
                    value={cat.id}
                    onChange={(e) =>
                      updateCategory(catIdx, (c) => ({
                        ...c,
                        id: e.target.value,
                      }))
                    }
                    aria-label="Folder id"
                    title="Folder ID"
                    className="h-9 w-28 px-2 font-mono text-xs text-slate-400"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => addProjectToCategory(catIdx)}
                    className="key h-9 px-3 text-sm font-medium"
                  >
                    <Plus size={12} />
                    Add Project
                  </button>
                  <ReorderButtons
                    index={catIdx}
                    total={projectsSection.categories.length}
                    onMoveUp={() =>
                      updateProjectsSection({
                        categories: moveArrayItem(
                          projectsSection.categories,
                          catIdx,
                          catIdx - 1,
                        ),
                      })
                    }
                    onMoveDown={() =>
                      updateProjectsSection({
                        categories: moveArrayItem(
                          projectsSection.categories,
                          catIdx,
                          catIdx + 1,
                        ),
                      })
                    }
                    labelPrefix="folder"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateProjectsSection({
                        categories: projectsSection.categories.filter(
                          (_, i) => i !== catIdx,
                        ),
                      })
                    }
                    disabled={projectsSection.categories.length <= 1}
                    title="Delete folder"
                    className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:pointer-events-none disabled:opacity-30"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {cat.projects.length === 0 ? (
                <p className="py-3 text-center font-mono text-xs text-slate-400">
                  Empty folder. Click &ldquo;Add Project&rdquo; above to create one.
                </p>
              ) : (
                <div className="space-y-3">
                  {cat.projects.map((proj, projIdx) => {
                    const isOpen = Boolean(expandedIds[proj.id]);
                    const updateProj = (patch: Partial<Project>) => {
                      if (
                        typeof patch.id === "string" &&
                        patch.id !== proj.id &&
                        expandedIds[proj.id]
                      ) {
                        const oldId = proj.id;
                        const newId = patch.id;
                        setExpandedIds((prev) => {
                          const next = { ...prev };
                          delete next[oldId];
                          next[newId] = true;
                          return next;
                        });
                      }
                      updateCategory(catIdx, (c) => {
                        const copy = [...c.projects];
                        copy[projIdx] = { ...copy[projIdx], ...patch };
                        return { ...c, projects: copy };
                      });
                    };
                    const updateArchLayer = (
                      layer: ArchitectureLayer,
                      values: string[],
                    ) => {
                      const currentArch = { ...(proj.architecture ?? {}) };
                      if (values.length === 0) {
                        delete currentArch[layer];
                      } else {
                        currentArch[layer] = values;
                      }
                      updateProj({
                        architecture:
                          Object.keys(currentArch).length > 0
                            ? currentArch
                            : undefined,
                      });
                    };

                    return (
                      <div
                        key={projIdx}
                        className="overflow-hidden rounded-lg border border-(--key-line) bg-(--sheet-raised)"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                          <button
                            type="button"
                            onClick={() => toggleProjectExpand(proj.id)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            {isOpen ? (
                              <ChevronDown
                                size={14}
                                className="shrink-0 text-sky-400"
                              />
                            ) : (
                              <ChevronRight
                                size={14}
                                className="shrink-0 text-slate-400"
                              />
                            )}
                            <span className="truncate font-display text-base font-medium text-white">
                              {proj.title || "Untitled Project"}
                            </span>
                            <span className="hidden truncate font-mono text-xs text-slate-400 sm:inline">
                              {proj.filename}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-xs ${
                                proj.status === "live"
                                  ? "bg-emerald-400/15 text-emerald-300"
                                  : proj.status === "working"
                                    ? "bg-sky-400/15 text-sky-300"
                                    : "bg-white/8 text-slate-400"
                              }`}
                            >
                              {proj.status}
                            </span>
                            {proj.featured && (
                              <span className="rounded bg-amber-400/15 px-1.5 py-0.5 font-mono text-xs text-amber-300">
                                featured
                              </span>
                            )}
                          </button>

                          <div className="flex items-center gap-1">
                            <ReorderButtons
                              index={projIdx}
                              total={cat.projects.length}
                              onMoveUp={() =>
                                updateCategory(catIdx, (c) => ({
                                  ...c,
                                  projects: moveArrayItem(
                                    c.projects,
                                    projIdx,
                                    projIdx - 1,
                                  ),
                                }))
                              }
                              onMoveDown={() =>
                                updateCategory(catIdx, (c) => ({
                                  ...c,
                                  projects: moveArrayItem(
                                    c.projects,
                                    projIdx,
                                    projIdx + 1,
                                  ),
                                }))
                              }
                              labelPrefix="project"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateCategory(catIdx, (c) => ({
                                  ...c,
                                  projects: c.projects.filter(
                                    (_, i) => i !== projIdx,
                                  ),
                                }))
                              }
                              title="Delete project"
                              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-400"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="space-y-4 border-t border-white/8 p-4">
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                              <FieldRow label="Title">
                                <ConsoleInput
                                  value={proj.title}
                                  onChange={(e) =>
                                    updateProj({ title: e.target.value })
                                  }
                                />
                              </FieldRow>
                              <FieldRow label="IDE Filename" hint=".tsx / .js / .md">
                                <ConsoleInput
                                  value={proj.filename}
                                  onChange={(e) =>
                                    updateProj({ filename: e.target.value })
                                  }
                                  className="font-mono text-xs"
                                />
                              </FieldRow>
                              <FieldRow label="Project ID" hint="Unique slug">
                                <ConsoleInput
                                  value={proj.id}
                                  onChange={(e) =>
                                    updateProj({ id: e.target.value })
                                  }
                                  className="font-mono text-xs"
                                />
                              </FieldRow>
                              <FieldRow label="Status">
                                <select
                                  value={proj.status}
                                  onChange={(e) =>
                                    updateProj({
                                      status: e.target.value as ProjectStatus,
                                    })
                                  }
                                  className="console-select h-10 w-full rounded-lg border border-(--key-line) bg-(--well) px-3 text-sm text-slate-100"
                                >
                                  <option value="live">live (with demo preview)</option>
                                  <option value="working">working (active)</option>
                                  <option value="soon">soon (coming soon)</option>
                                </select>
                              </FieldRow>
                              <FieldRow label="Folder">
                                <select
                                  value={catIdx}
                                  onChange={(e) =>
                                    moveProjectToCategory(
                                      catIdx,
                                      projIdx,
                                      Number(e.target.value),
                                    )
                                  }
                                  className="console-select h-10 w-full rounded-lg border border-(--key-line) bg-(--well) px-3 text-sm text-slate-100"
                                >
                                  {projectsSection.categories.map((c, i) => (
                                    <option key={c.id} value={i}>
                                      projects/{c.label}
                                    </option>
                                  ))}
                                </select>
                              </FieldRow>
                              <FieldRow label="Featured Badge">
                                <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-(--key-line) bg-(--well) px-3 text-sm text-slate-300">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(proj.featured)}
                                    onChange={(e) =>
                                      updateProj({
                                        featured: e.target.checked || undefined,
                                      })
                                    }
                                    className="accent-sky-400"
                                  />
                                  Mark as featured
                                </label>
                              </FieldRow>
                            </div>

                            <FieldRow label="Tagline">
                              <ConsoleInput
                                value={proj.tagline}
                                onChange={(e) =>
                                  updateProj({ tagline: e.target.value })
                                }
                                className="font-mono text-xs"
                              />
                            </FieldRow>

                            <FieldRow label="Description">
                              <ConsoleTextarea
                                value={proj.description}
                                onChange={(e) =>
                                  updateProj({ description: e.target.value })
                                }
                              />
                            </FieldRow>

                            <div className="grid gap-3 sm:grid-cols-2">
                              <FieldRow label="GitHub Repo URL" hint="Optional">
                                <ConsoleInput
                                  type="url"
                                  value={proj.repo ?? ""}
                                  onChange={(e) =>
                                    updateProj({
                                      repo: e.target.value || undefined,
                                    })
                                  }
                                  placeholder="https://github.com/..."
                                  className="font-mono text-xs"
                                />
                              </FieldRow>
                              <FieldRow label="Live Demo URL" hint="Optional">
                                <ConsoleInput
                                  type="url"
                                  value={proj.demo ?? ""}
                                  onChange={(e) =>
                                    updateProj({
                                      demo: e.target.value || undefined,
                                    })
                                  }
                                  placeholder="https://..."
                                  className="font-mono text-xs"
                                />
                              </FieldRow>
                            </div>

                            <FieldRow
                              label="Preview Image"
                              hint="Optional. Replaces the iframe if the demo blocks embedding"
                            >
                              <ConsoleInput
                                value={proj.previewImage ?? ""}
                                onChange={(e) =>
                                  updateProj({
                                    previewImage: e.target.value || undefined,
                                  })
                                }
                                placeholder="/previews/..."
                                className="font-mono text-xs"
                              />
                            </FieldRow>

                            <FieldRow label="Tech Stack Chips">
                              <StringListEditor
                                variant="chips"
                                items={proj.stack}
                                onChange={(stack) => updateProj({ stack })}
                                placeholder="Add tech chip and press Enter..."
                              />
                            </FieldRow>

                            <details className="rounded-lg border border-(--key-line) bg-(--sheet-raised) p-3">
                              <summary className="cursor-pointer font-mono text-xs font-medium text-slate-300 select-none">
                                System Architecture Layers (optional)
                              </summary>
                              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                {ARCHITECTURE_LAYERS.map((layer) => (
                                  <div
                                    key={layer}
                                    className="rounded border border-(--key-line) bg-(--sheet-raised) p-2.5"
                                  >
                                    <span className="mb-2 block text-sm font-medium text-slate-400">
                                      {layer}
                                    </span>
                                    <StringListEditor
                                      variant="chips"
                                      items={proj.architecture?.[layer] ?? []}
                                      onChange={(values) =>
                                        updateArchLayer(layer, values)
                                      }
                                      placeholder={`Add ${layer} item...`}
                                      emptyText="None"
                                    />
                                  </div>
                                ))}
                              </div>
                            </details>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

export function ContactEditor({ draft, onChange }: EditorProps) {
  const { contact, personal } = draft;

  return (
    <div className="space-y-6">
      <SectionCard
        title="Call to Action & Messaging"
        description="Contact cards automatically pull Email, GitHub, and LinkedIn from the Personal tab."
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldRow label="Section Kicker Title" htmlFor="c-title">
              <ConsoleInput
                id="c-title"
                value={contact.title}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    contact: { ...contact, title: e.target.value },
                  })
                }
              />
            </FieldRow>
            <FieldRow label="Heading" htmlFor="c-heading">
              <ConsoleInput
                id="c-heading"
                value={contact.heading}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    contact: { ...contact, heading: e.target.value },
                  })
                }
              />
            </FieldRow>
          </div>
          <FieldRow label="Description" htmlFor="c-desc">
            <ConsoleTextarea
              id="c-desc"
              value={contact.description}
              onChange={(e) =>
                onChange({
                  ...draft,
                  contact: { ...contact, description: e.target.value },
                })
              }
            />
          </FieldRow>
        </div>

        <div className="mt-5 grid gap-3 border-t border-white/8 pt-4 sm:grid-cols-3">
          <div className="rounded-lg border border-(--key-line) bg-(--sheet-raised) p-3">
            <span className="text-xs font-medium text-slate-300">
              Email Card
            </span>
            <p className="mt-1 truncate font-mono text-xs text-slate-200">
              {personal.email}
            </p>
          </div>
          <div className="rounded-lg border border-(--key-line) bg-(--sheet-raised) p-3">
            <span className="text-xs font-medium text-slate-400">
              GitHub Card
            </span>
            <p className="mt-1 truncate font-mono text-xs text-slate-200">
              @{personal.githubUsername}
            </p>
          </div>
          <div className="rounded-lg border border-(--key-line) bg-(--sheet-raised) p-3">
            <span className="text-xs font-medium text-slate-300">
              LinkedIn Card
            </span>
            <p className="mt-1 truncate font-mono text-xs text-slate-200">
              {personal.linkedinHandle}
            </p>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}

export function RawJsonEditor({ draft, onChange }: EditorProps) {
  const [text, setText] = useState(() => JSON.stringify(draft, null, 2));
  const [copied, setCopied] = useState(false);
  const [parseStatus, setParseStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleSyncFromDraft = () => {
    setText(JSON.stringify(draft, null, 2));
    setParseStatus({ ok: true, message: "Synced editor with current draft." });
  };

  const handleApply = () => {
    try {
      const parsed = JSON.parse(text);
      const validation = validatePortfolioContent(parsed);
      if (!validation.ok) {
        setParseStatus({
          ok: false,
          message: validation.errors.slice(0, 3).join(" "),
        });
        return;
      }
      onChange(validation.data);
      setText(JSON.stringify(validation.data, null, 2));
      setParseStatus({
        ok: true,
        message: "Applied valid JSON to draft. Click Save Changes to persist.",
      });
    } catch (err) {
      setParseStatus({
        ok: false,
        message: err instanceof Error ? err.message : "Invalid JSON syntax.",
      });
    }
  };

  const handleDownload = () => {
    const blob = new Blob([`${JSON.stringify(draft, null, 2)}\n`], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "portfolio.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      setText(reader.result);
      try {
        const parsed = JSON.parse(reader.result);
        const validation = validatePortfolioContent(parsed);
        if (validation.ok) {
          onChange(validation.data);
          setParseStatus({
            ok: true,
            message: `Loaded ${file.name} into draft.`,
          });
        } else {
          setParseStatus({
            ok: false,
            message: validation.errors.slice(0, 3).join(" "),
          });
        }
      } catch {
        setParseStatus({ ok: false, message: "Uploaded file is not valid JSON." });
      }
    };
    reader.readAsText(file);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(draft, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <SectionCard
      title="Raw JSON & Backup"
      description="Inspect, export, or bulk-import the entire portfolio schema."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncFromDraft}
            className="key h-9 px-3 text-sm font-medium"
          >
            Refresh from Draft
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="key h-9 px-3 text-sm font-medium"
          >
            {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="key h-9 px-3 text-sm font-medium"
          >
            <Download size={12} />
            Export
          </button>
          <label className="key h-9 px-3 text-sm font-medium cursor-pointer">
            <Upload size={12} />
            Import
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => handleImportFile(e.target.files?.[0])}
            />
          </label>
        </div>
      }
    >
      <div className="space-y-3">
        <ConsoleTextarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          className="min-h-[420px] font-mono text-xs leading-5"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          {parseStatus ? (
            <p
              className={`font-mono text-xs ${
                parseStatus.ok ? "text-emerald-300" : "text-red-300"
              }`}
            >
              {parseStatus.message}
            </p>
          ) : (
            <span className="font-mono text-xs text-slate-400">
              Edit JSON directly and click Apply to validate into your draft.
            </span>
          )}
          <button
            type="button"
            onClick={handleApply}
            className="key key-primary h-9 px-3 text-sm font-medium"
          >
            Apply JSON to Draft
          </button>
        </div>
      </div>
    </SectionCard>
  );
}
