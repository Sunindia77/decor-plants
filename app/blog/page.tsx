import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Header from "@/components/Header";
import SiteFooter from "@/components/SiteFooter";
import { plantGuides } from "@/data/plant-guides";

export const metadata: Metadata = {
  title: "Plant Care Guides",
  description: "Practical plant care guides for watering, light, placement and indoor gardening.",
};

export default function BlogPage() {
  return (
    <main className="shop-page">
      <Header />
      <section className="blog-page">
        <div className="blog-heading">
          <span>PLANT GUIDES</span>
          <h1>Grow with confidence.</h1>
          <p>Simple, practical guidance for healthier plants and happier spaces.</p>
        </div>
        <div className="blog-grid">
          {plantGuides.map((guide) => (
            <Link className="blog-card" href={`/blog/${guide.slug}`} key={guide.slug}>
              <div className="blog-card-image">
                <Image src={guide.image} alt="" fill sizes="(max-width: 760px) 100vw, 33vw" />
                <span>{guide.category}</span>
              </div>
              <div className="blog-card-content">
                <small>{guide.readTime}</small>
                <h2>{guide.title}</h2>
                <p>{guide.excerpt}</p>
                <b>Read guide <i className="bi bi-arrow-right" /></b>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
