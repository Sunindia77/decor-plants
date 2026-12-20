import Image from "next/image";
import Link from "next/link";
import ProductCard from "@/components/ProductCard";
import { shopCategories } from "@/data/categories";
import { products } from "@/data/products";
import { plantGuides } from "@/data/plant-guides";

const featuredProducts = Array.from(
  new Map(
    shopCategories
  .flatMap(({ label }) => {
    const featured = products.find(
      (product) => product.category === label && product.featured && product.stock > 0,
    );
    const product = featured ?? products.find((entry) => entry.category === label && entry.stock > 0);
    return product ? [product] : [];
  })
  .map((product) => [product.id, product] as const),
  ).values(),
).slice(0, 4);
const categoryCards = Array.from(
  new Map(
    shopCategories.flatMap((category) => {
      const product = products.find((item) => item.category === category.label);
      return product ? [[category.label, { ...category, product }] as const] : [];
    }),
  ).values(),
);
const lowMaintenanceProduct = products.find((item) => item.tags.includes("Low Maintenance"));
const allCategoryCards = [
  ...categoryCards,
  ...(lowMaintenanceProduct
    ? [{ label: "Low Maintenance" as const, product: lowMaintenanceProduct, subcategories: [] }]
    : []),
].filter((card, index, cards) =>
  cards.findIndex((candidate) => candidate.label === card.label) === index,
).slice(0, 6);

const benefits = [
  { icon: "bi-grid", title: "Wide Plant Collection", text: "Indoor, Outdoor & more" },
  { icon: "bi-shield-check", title: "Healthy & Handpicked", text: "Nursery quality plants" },
  { icon: "bi-truck", title: "Safe & Fast Delivery", text: "Across Pune" },
  { icon: "bi-headset", title: "Expert Plant Support", text: "Care tips & guidance" },
];

export default function StorefrontHome() {
  return (
    <>
      <section className="storefront-hero" id="home">
        <div className="storefront-hero-copy">
          <span className="storefront-kicker">A greener home starts here</span>
          <h1>Bring Nature <em>Closer to Home</em></h1>
          <p>
            Discover handpicked indoor &amp; outdoor plants, stylish planters and easy plant care solutions
            for a healthier, happier space.
          </p>
          <div className="storefront-hero-actions">
            <Link className="storefront-button" href="/shop">
              Shop Plants Now <i className="bi bi-arrow-up-right" aria-hidden="true" />
            </Link>
            <Link className="storefront-button storefront-button-secondary" href="/services/garden-maintenance">
              <i className="bi bi-play-circle" aria-hidden="true" /> Plant Care Guide
            </Link>
          </div>
          <div className="storefront-proof">
            <span className="storefront-love-row" aria-label="More than 2500 happy plant lovers">
              <span className="storefront-love-faces" aria-hidden="true"><b>🙂</b><b>🌿</b><b>😊</b></span>
              <strong>2,500+</strong><span>Happy Plant Lovers</span>
            </span>
            <span className="storefront-rating"><i className="bi bi-star-fill" /><i className="bi bi-star-fill" /><i className="bi bi-star-fill" /><i className="bi bi-star-fill" /><i className="bi bi-star-fill" /></span>
          </div>
        </div>
        <div className="storefront-hero-art">
          <Image
            src="/images/garden/grow-greener-living-room-oasis.png"
            alt="A sunny, plant-filled living room with the Grow Greener Live Better message"
            fill
            priority
            sizes="(max-width: 760px) 100vw, 54vw"
          />
          <div className="storefront-image-note">
            <span>Transform your space</span>
            <strong>with plants.</strong>
          </div>
        </div>
      </section>

      <section className="storefront-benefits" aria-label="Why shop with Decor-Plants">
        {benefits.map((benefit) => (
          <article className="storefront-benefit" key={benefit.title}>
            <span><i className={`bi ${benefit.icon}`} aria-hidden="true" /></span>
            <div>
              <h3>{benefit.title}</h3>
              <p>{benefit.text}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="storefront-categories" id="categories" aria-labelledby="storefront-categories-title">
        <div className="storefront-section-heading">
          <div>
            <h2 id="storefront-categories-title">Explore by <span>Category</span></h2>
            <p>Find the perfect plant for your home, office or gifting.</p>
          </div>
        </div>
        <div className="storefront-category-grid">
          {allCategoryCards.map(({ label, product }) => (
            <Link
              className="storefront-category-card"
              href={`/shop?category=${encodeURIComponent(label)}`}
              key={label}
            >
              <span className="storefront-category-image">
                <Image src={product.image} alt="" fill sizes="(max-width: 560px) 42vw, 18vw" />
              </span>
              <span className="storefront-category-label">{label}</span>
              <i className="bi bi-arrow-up-right" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="storefront-featured" aria-labelledby="storefront-featured-title">
        <div className="storefront-section-heading">
          <div>
            <span className="storefront-kicker">Handpicked for your home</span>
            <h2 id="storefront-featured-title">Our Best Sellers</h2>
          </div>
          <Link className="storefront-text-link" href="/shop">
            See the whole collection <i className="bi bi-arrow-right" aria-hidden="true" />
          </Link>
        </div>
        <div className="storefront-product-grid">
          {featuredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <section className="storefront-care" id="about">
        <div className="storefront-care-image">
          <Image
            src="/images/garden/garden-maintenance.png"
            alt="A thoughtfully designed plant-filled lounge"
            fill
            sizes="(max-width: 767px) 100vw, 34vw"
          />
        </div>
        <div>
          <h2>Plant Care Made Simple</h2>
          <p>Easy tips, guides and expert advice to keep your plants healthy and thriving.</p>
          <Link className="storefront-button storefront-button-light" href="/blog">
            Read Plant Guides <i className="bi bi-arrow-right" aria-hidden="true" />
          </Link>
        </div>
        <div className="storefront-guide-preview">
          {plantGuides.slice(0, 2).map((guide) => (
            <Link href={`/blog/${guide.slug}`} key={guide.slug}>
              <span><i className="bi bi-journal-text" /></span>
              <b>{guide.title}</b>
              <small>{guide.readTime}</small>
            </Link>
          ))}
        </div>
      </section>

      <section className="storefront-gift-banner" aria-label="Green gifts">
        <div className="storefront-gift-art" aria-hidden="true"><i className="bi bi-gift" /></div>
        <h2>Looking for a<br /><em>Green Gift?</em></h2>
        <p>Surprise your loved ones with<br />beautiful, long-lasting plants.</p>
        <Link href="/shop?category=Plant%20Combos">Shop Gift Plants <i className="bi bi-arrow-right" /></Link>
      </section>
    </>
  );
}
