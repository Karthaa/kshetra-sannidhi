import { notFound } from "next/navigation";

// Any address under a language that no page claims ends here, so the reader
// gets the not-found page in their language.
export default function CatchAll() {
  notFound();
}

export function generateStaticParams() {
  return [{ rest: ["not-found"] }];
}
