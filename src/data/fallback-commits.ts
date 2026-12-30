export interface ActivityCommit {
  hash: string;
  message: string;
}

export interface ActivityData {
  [projectId: string]: ActivityCommit[];
}

export const fallbackActivityData: ActivityData = {
  stylenome: [
    {
      hash: "b24afba",
      message: "feat(web): add an About page and open login and sign-up to search",
    },
    {
      hash: "978a5e1",
      message:
        "feat(web): add guides on colors and fonts, DESIGN.md and design changes",
    },
    {
      hash: "ed9de1e",
      message:
        "feat(web): offer the policies to search engines and describe the publisher",
    },
  ],
};
