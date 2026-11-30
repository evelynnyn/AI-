import helplineList from "@/data/catalog/helplines.json";

export interface Helpline {
  name: string;
  number: string;
  note: string;
}

/** Taiwan helplines shown with the crisis message (SEC-01); the same file the AI rules use. */
export const HELPLINES: readonly Helpline[] = helplineList;

/** tel: link for a helpline; "119／110" dials the first number. */
export function telHref(number: string): string {
  return `tel:${number.split("／")[0]}`;
}

/** Strip Markdown the model sometimes still writes (** bold, # headings). */
export function stripMarkdown(text: string): string {
  return text.replace(/\*\*/g, "").replace(/^#{1,6}\s*/gm, "");
}
