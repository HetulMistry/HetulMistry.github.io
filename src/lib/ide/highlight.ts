export type TokenKind = "plain"|"keyword"|"string"|"comment"|"number"|"function"|"type"|"tag"|"punct";
export interface Token { text: string; kind: TokenKind }

const languages = new Map(Object.entries({
  ts: "ts", mts: "ts", cts: "ts", tsx: "tsx", js: "js", mjs: "js", cjs: "js", jsx: "jsx",
  json: "json", css: "css", html: "html", htm: "html", yaml: "yaml", yml: "yaml",
  md: "md", markdown: "md", sh: "sh", bash: "sh", zsh: "sh",
}));

export function languageFor(path: string): string {
  const ext = /\.([^./]+)$/.exec(path.toLowerCase())?.[1];
  return languages.get(ext ?? "") ?? "plain";
}

const keywords = new Set((
  "as async await break case catch class const continue debugger declare default delete do else enum " +
  "export extends false finally for from function if implements import in instanceof interface let new " +
  "null of private protected public readonly return satisfies static super switch this throw true try " +
  "type typeof undefined var void while yield then fi done esac echo local exit yes no"
).split(" "));
const types = new Set("string number boolean any unknown never object bigint symbol".split(" "));

export function highlight(code: string, language: string): Token[][] {
  const script = ["ts", "tsx", "js", "jsx"].includes(language);
  const markup = ["jsx", "tsx", "html"].includes(language);
  const hash = language === "yaml" || language === "sh";
  const markdown = language === "md";
  const word = language === "css" || hash ? /[\w$-]/y : /[\w$]/y;
  let closing = "";

  return code.split("\n").map((line): Token[] => {
    if (!languages.has(language)) return [{ text: line, kind: "plain" }];
    const tokens: Token[] = [];
    let i = 0;
    while (i < line.length) {
      const start = i;
      const c = line[i];
      let kind: TokenKind = "plain";
      if (!closing) {
        if ((script && line.startsWith("//", i)) || (hash && c === "#" && (!i || /\s/.test(line[i-1])))) {
          kind = "comment";
          i = line.length;
        } else if ((script || language === "css") && line.startsWith("/*", i)) {
          closing = "*/";
          i += 2;
        } else if ((markup || markdown) && line.startsWith("<!--", i)) {
          closing = "-->";
          i += 4;
        } else if (markdown && !i && c === "#") {
          kind = "keyword";
          i = line.length;
        } else if ((c === "\u0060" && (script || markdown || language === "sh"))
          || (!markdown && (c === '"' || c === "'"))) {
          closing = c;
          i++;
        } else if (/\s/.test(c)) {
          while (i < line.length && /\s/.test(line[i])) i++;
        } else if (/\d/.test(c)) {
          kind = "number";
          while (i < line.length && /[\w.]/.test(line[i])) i++;
        } else if (/[\w$]/.test(c)) {
          word.lastIndex = i;
          while (word.test(line)) i++;
          const name = line.slice(start, i);
          let next = i;
          while (next < line.length && /\s/.test(line[next])) next++;
          if (markup && (line[start-1] === "<" || line.slice(start-2, start) === "</")) kind = "tag";
          else if ((language === "yaml" || language === "css") && line[next] === ":") kind = "keyword";
          else if ((script || hash || language === "json") && keywords.has(name)) kind = "keyword";
          else if ((script || language === "css") && line[next] === "(") kind = "function";
          else if (script && (types.has(name) || /[A-Z]/.test(c))) kind = "type";
        } else {
          kind = "punct";
          i++;
        }
      }
      if (closing) {
        if (closing.length > 1) {
          kind = "comment";
          const end = line.indexOf(closing, i);
          i = end < 0 ? line.length : end + closing.length;
          if (end >= 0) closing = "";
        } else {
          kind = "string";
          while (i < line.length) {
            const char = line[i++];
            if (char === "\\") i = Math.min(i + 1, line.length);
            else if (char === closing) {
              closing = "";
              break;
            }
          }
          if (closing !== "\u0060") closing = "";
        }
      }
      tokens.push({ text: line.slice(start, i), kind });
    }
    return tokens;
  });
}
