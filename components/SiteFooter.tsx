import Image from "next/image";
import Link from "next/link";
import siteContent from "@/src/content/siteContent.json";

const whatsappUrl = `https://wa.me/${siteContent.site.whatsappNumber.replace(/\D/g, "")}`;

const shopLinks = [
  { label: "All Plants", href: "/shop" },
  { label: "Indoor Plants", href: "/shop?category=Indoor%20Plants" },
  { label: "Outdoor Plants", href: "/shop?category=Outdoor%20Plants" },
  { label: "Planters & Pots", href: "/shop?category=Planters" },
  { label: "Plant Combos", href: "/shop?category=Plant%20Combos" },
  { label: "Plant Care", href: "/shop?category=Plant%20Care" },
];

const quickLinks = [
  { label: "Plant Guides", href: "/blog" },
  { label: "About Decor-Plants", href: "/#about" },
  { label: "My Account", href: "/account" },
  { label: "Track Order", href: "/account" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms & Conditions", href: "/terms-and-conditions" },
];

export default function SiteFooter() {
  return (
    <footer className="site-footer" id="contact">
      <div className="site-footer-main">
        <div className="site-footer-brand">
          <Link href="/" aria-label="Decor-Plants home">
            <Image
              src="/images/garden/logo-decor-plants.png"
              width={2048}
              height={768}
              alt="Decor-Plants"
            />
          </Link>
          <p>Thoughtful plants and garden care for the spaces where life happens.</p>
          <a href="mailto:info@decor-plants.com">info@decor-plants.com</a>
          <a href="tel:+918788159687">+91 87881 59687</a>
        </div>
        <div className="site-footer-links">
          <h2>Shop</h2>
          {shopLinks.map((link) => (
            <Link href={link.href} key={link.label}>{link.label}</Link>
          ))}
        </div>
        <div className="site-footer-links">
          <h2>Quick Links</h2>
          {quickLinks.map((link) => (
            <Link href={link.href} key={link.label}>{link.label}</Link>
          ))}
        </div>
        <div className="site-footer-note">
          <h2>Stay in the Green Loop</h2>
          <p>Get plant care tips, new arrivals and exclusive offers.</p>
          <form className="site-footer-newsletter" action="/shop">
            <input type="email" aria-label="Email address" placeholder="Enter your email" />
            <button type="submit" aria-label="Subscribe"><i className="bi bi-send-fill" /></button>
          </form>
          <div className="site-footer-whatsapp">
            <a
              className="site-footer-qr-link"
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Scan or open WhatsApp to chat with Decor-Plants"
            >
              <Image
                src="/images/garden/WhatsApp%20BarCode%20Account2020.png"
                width={160}
                height={160}
                sizes="112px"
                loading="eager"
                alt="WhatsApp QR code for Decor-Plants"
              />
            </a>
            <div>
              <strong>Prefer WhatsApp?</strong>
              <span>Scan the code to start a chat.</span>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <i className="bi bi-whatsapp" aria-hidden="true" /> Message us
              </a>
            </div>
          </div>
        </div>
      </div>
      <div className="site-footer-bottom">
        <span>© {new Date().getFullYear()} Decor-Plants. Grown with care in Pune.</span>
        <span>Plants for living, growing and everything in between.</span>
      </div>
    </footer>
  );
}
