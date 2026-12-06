// Central portfolio content and project metadata, synced with portfolio.json.
import rawPortfolio from "./portfolio.json";
import {
  hydratePortfolioData,
  type ArchitectureLayer,
  type FocusArea,
  type PortfolioContent,
  type PortfolioData,
  type Project,
  type ProjectCategory,
  type ProjectStatus,
  type SkillCategory,
  type SkillIconName,
} from "./portfolioSchema";

export type {
  ArchitectureLayer,
  FocusArea,
  PortfolioContent,
  PortfolioData,
  Project,
  ProjectCategory,
  ProjectStatus,
  SkillCategory,
  SkillIconName,
};

export const portfolioContent = rawPortfolio as PortfolioContent;

export const portfolioData: PortfolioData = hydratePortfolioData(portfolioContent);
