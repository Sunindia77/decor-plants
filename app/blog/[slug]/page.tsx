import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import SiteFooter from "@/components/SiteFooter";
import { plantGuides } from "@/data/plant-guides";

type GuidePageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return plantGuides.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: GuidePageProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = plantGuides.find((item) => item.slug === slug);
  return guide
    ? { title: guide.title, description: guide.excerpt }
    : { title: "Plant Guide" };
}

export default async function GuidePage({ params }: GuidePageProps) {
  const { slug } = await params;
  const guide = plantGuides.find((item) => item.slug === slug);
  if (!guide) notFound();

  return (
    <main className="shop-page">
      <Header />
      <article className="blog-article">
        <Link className="blog-back" href="/blog"><i className="bi bi-arrow-left" /> All plant guides</Link>
        <div className="blog-article-heading">
          <span>{guide.category} · {guide.readTime}</span>
          <h1>{guide.title}</h1>
          <p>{guide.excerpt}</p>
        </div>
        <div className="blog-article-image">
          <Image src={guide.image} alt={guide.title} fill sizes="(max-width: 760px) 100vw, 1120px" priority />
        </div>
        <div className="blog-article-body">
          {guide.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              <p>{section.content}</p>
            </section>
          ))}
          <Link className="storefront-button" href="/shop">Browse suitable plants <i className="bi bi-arrow-right" /></Link>
        </div>
      </article>
      <SiteFooter />
    </main>
  );
}
