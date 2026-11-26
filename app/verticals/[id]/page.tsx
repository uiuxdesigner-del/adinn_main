import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServiceDetail } from "@/components/services/service-detail";
import { cases } from "@/lib/cases";
import { serviceDetails } from "@/lib/services";
import { verticalPages } from "@/lib/vertical-pages";
import { verticals } from "@/lib/verticals";

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return verticals.map((v) => ({ id: v.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const v = verticals.find((x) => x.id === id);
  if (!v) return {};
  const d = serviceDetails.find((x) => x.id === id);
  return {
    title: v.name,
    description: d ? `${d.achieves} ${d.delivers}` : v.description,
    alternates: { canonical: `/verticals/${id}` },
  };
}

export default async function VerticalPage({ params }: Props) {
  const { id } = await params;
  const v = verticals.find((x) => x.id === id);
  const d = serviceDetails.find((x) => x.id === id);
  const page = verticalPages[id as keyof typeof verticalPages];
  if (!v || !d || !page) notFound();
  const work = cases.filter((c) => page.caseIds.includes(c.id));
  return <ServiceDetail id={v.id} work={work} />;
}
