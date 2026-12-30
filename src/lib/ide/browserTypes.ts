export interface ReaderSpan {
  text: string;
  href?: string;
  bold?: boolean;
  code?: boolean;
}

export type ReaderBlock =
  | { type: "heading"; level: number; spans: ReaderSpan[] }
  | { type: "text" | "item" | "quote"; spans: ReaderSpan[] }
  | { type: "code"; text: string }
  | { type: "image"; src: string; alt: string };

export interface PageInfo {
  url: string;
  status: number;
  redirected: boolean;
  headers: Record<string, string>;
  contentType: string;
  title: string;
  description: string;
  frameable: boolean;
  /** Which header refused framing, when one did. */
  blockedBy?: string;
  blocks: ReaderBlock[];
  truncated: boolean;
}
