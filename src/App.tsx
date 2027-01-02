import React, { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface ChocolateBox {
  id: string;
  name: string;
  notes: string;
  pieces: string;
  price: number;
  image: string;
}

const CHOCOLATE_BOXES: ChocolateBox[] = [
  {
    id: 'madagascar-dark',
    name: '72% Madagascar Single-Origin',
    notes: 'Roasted cacao nibs, dark cherry, velvety espresso finish',
    pieces: '12 Pieces',
    price: 38,
    image: 'https://images.unsplash.com/photo-1548907040-4baa42d10919?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'gold-praline',
    name: '24K Gold-Leaf Hazelnut Praline',
    notes: 'Piedmont roasted hazelnut, silky milk chocolate ganache',
    pieces: '16 Pieces',
    price: 54,
    image: 'https://images.unsplash.com/photo-1511381939415-e44015466834?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'champagne-truffle',
    name: 'Champagne & Sea-Salt Truffles',
    notes: 'Aged Marc de Champagne cream, flaky Maldon sea salt',
    pieces: '12 Pieces',
    price: 46,
    image: 'https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'grand-atelier',
    name: 'The Grand Atelier Reserve',
    notes: 'Curated collector’s box of all signature ganaches & pralines',
    pieces: '24 Pieces',
    price: 88,
    image: 'https://images.unsplash.com/photo-1606312619070-d48b4c652a52?auto=format&fit=crop&w=900&q=80',
  },
];

export default function App() {
  const pageRef = useRef<HTMLDivElement>(null);
  const [selectedBox, setSelectedBox] = useState<string>(CHOCOLATE_BOXES[0].id);
  const [quantity, setQuantity] = useState<number>(1);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const activeBox = CHOCOLATE_BOXES.find((b) => b.id === selectedBox) || CHOCOLATE_BOXES[0];
  const total = activeBox.price * quantity;

  useEffect(() => {
    const lenis = new Lenis({ duration: 1.2, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.reveal-up').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 60, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 85%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      });

      gsap.fromTo(
        '.stagger-card',
        { y: 50, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.85,
          stagger: 0.12,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.cards-grid',
            start: 'top 80%',
            toggleActions: 'play none none reverse',
          },
        }
      );
    }, pageRef);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div
      ref={pageRef}
      className="min-h-screen bg-[#FAF7F2] text-[#2B1810]"
      style={{ fontFamily: '"Inter", sans-serif' }}
    >
      {/* Cover Section */}
      <section className="relative h-screen w-full overflow-hidden bg-[#1D100A]">
        <img
          src="/cho.avif"
          alt="Handcrafted artisanal chocolates"
          className="absolute inset-0 h-full w-full object-cover animate-ken-burns"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1D100A]/85 via-[#1D100A]/35 to-[#1D100A]/45" />

        <header className="relative z-10 flex items-center justify-between px-6 py-6 md:px-14">
          <span
            className="text-xl md:text-2xl tracking-[0.2em] uppercase text-white font-semibold"
            style={{ fontFamily: '"Cormorant Garamond", serif' }}
          >
            Velvet Cacao
          </span>
          <a
            href="#book"
            className="border border-white/60 bg-white/10 backdrop-blur-sm px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-white hover:bg-white hover:text-[#2B1810] transition-colors"
          >
            Book Chocolates
          </a>
        </header>

        <div className="relative z-10 flex h-[calc(100vh-88px)] flex-col justify-end px-6 pb-16 md:px-14 md:pb-24">
          <h1
            className="animate-slide-up text-6xl sm:text-7xl md:text-9xl font-semibold uppercase leading-[0.9] tracking-tight text-white max-w-4xl"
            style={{ fontFamily: '"Cormorant Garamond", serif' }}
          >
            Pure Cacao.
            <br />
            Crafted Slow.
          </h1>
          <p className="animate-slide-up-delay mt-5 max-w-md text-sm md:text-base text-white/85">
            Small-batch artisanal chocolates tempered by hand. Reserve your box for gifting or private tasting.
          </p>
        </div>
      </section>

      {/* Curated Collection (White & Brown Theme, Huge Editorial Type) */}
      <section className="mx-auto max-w-6xl px-6 py-24 md:px-12 md:py-36">
        <div className="reveal-up mb-16 flex flex-col md:flex-row md:items-end md:justify-between gap-6 border-b border-[#2B1810]/15 pb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-[#8C5A3C]">The Collection</p>
            <h2
              className="mt-3 text-5xl sm:text-6xl md:text-8xl font-semibold uppercase leading-[0.92] text-[#2B1810]"
              style={{ fontFamily: '"Cormorant Garamond", serif' }}
            >
              Signature
              <br />
              Boxes.
            </h2>
          </div>
          <p className="text-sm md:text-base text-[#6B4A38] max-w-sm">
            Freshly tempered every morning using single-origin cacao butter and zero preservatives.
          </p>
        </div>

        <div className="cards-grid grid grid-cols-1 md:grid-cols-2 gap-8">
          {CHOCOLATE_BOXES.map((box) => {
            const isSelected = box.id === selectedBox;
            return (
              <button
                key={box.id}
                type="button"
                onClick={() => {
                  setSelectedBox(box.id);
                  setSubmitted(false);
                }}
                className={`stagger-card group overflow-hidden text-left border transition-all duration-300 cursor-pointer ${
                  isSelected
                    ? 'border-[#2B1810] bg-[#2B1810] text-[#FAF7F2] shadow-2xl -translate-y-1'
                    : 'border-[#2B1810]/15 bg-white text-[#2B1810] hover:border-[#8C5A3C] hover:-translate-y-1'
                }`}
              >
                <div className="h-56 w-full overflow-hidden bg-[#1D100A]">
                  <img
                    src={box.image}
                    alt={box.name}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="p-8 md:p-10">
                  <div className="flex items-start justify-between gap-4">
                  <div>
                    <span
                      className={`text-xs uppercase tracking-[0.22em] ${
                        isSelected ? 'text-[#D4B08C]' : 'text-[#8C5A3C]'
                      }`}
                    >
                      {box.pieces}
                    </span>
                    <h3
                      className="mt-2 text-3xl md:text-4xl font-semibold leading-tight"
                      style={{ fontFamily: '"Cormorant Garamond", serif' }}
                    >
                      {box.name}
                    </h3>
                  </div>
                  <span className="text-xl font-medium">${box.price}</span>
                </div>
                <p
                  className={`mt-4 text-sm md:text-base ${
                    isSelected ? 'text-[#FAF7F2]/80' : 'text-[#6B4A38]'
                  }`}
                >
                  {box.notes}
                </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Booking Form */}
      <section id="book" className="bg-[#2B1810] text-[#FAF7F2] py-24 md:py-36 px-6 md:px-12">
        <div className="mx-auto max-w-4xl">
          <div className="reveal-up">
            <p className="text-xs uppercase tracking-[0.28em] text-[#D4B08C]">Reservation</p>
            <h2
              className="mt-3 text-5xl sm:text-6xl md:text-8xl font-semibold uppercase leading-[0.92]"
              style={{ fontFamily: '"Cormorant Garamond", serif' }}
            >
              Reserve
              <br />
              Your Box.
            </h2>
          </div>

          {submitted ? (
            <div className="reveal-up mt-12 border border-[#D4B08C]/40 bg-[#3A2218] p-8 md:p-10">
              <p className="text-xs uppercase tracking-[0.2em] text-[#D4B08C]">Confirmed</p>
              <h3
                className="mt-2 text-4xl font-semibold"
                style={{ fontFamily: '"Cormorant Garamond", serif' }}
              >
                Thank you, {customerName || 'Guest'}.
              </h3>
              <p className="mt-3 text-base text-[#FAF7F2]/80">
                Reserved <strong>{quantity} × {activeBox.name}</strong> (Total: ${total}) for{' '}
                <strong>{date || 'your selected date'}</strong>. We will reach out on{' '}
                <strong>{phone}</strong> to confirm delivery.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-6 border border-[#D4B08C] px-6 py-3 text-xs uppercase tracking-[0.2em] text-[#D4B08C] hover:bg-[#D4B08C] hover:text-[#2B1810] transition-colors"
              >
                Book Another Box
              </button>
            </div>
          ) : (
            <form onSubmit={handleBook} className="reveal-up mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-4 border border-[#FAF7F2]/15 bg-[#3A2218] p-6">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[#D4B08C]">Selected Box</p>
                  <p className="mt-1 text-xl font-medium">{activeBox.name}</p>
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-xs uppercase tracking-[0.15em] text-[#FAF7F2]/70">
                    Qty
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                    className="w-20 border border-[#FAF7F2]/25 bg-[#2B1810] px-3 py-2 text-center text-white focus:border-[#D4B08C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.18em] text-[#D4B08C] mb-2">
                  Your Name
                </label>
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full border border-[#FAF7F2]/20 bg-[#3A2218] px-4 py-3.5 text-white placeholder:text-white/40 focus:border-[#D4B08C] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.18em] text-[#D4B08C] mb-2">
                  Phone / WhatsApp
                </label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full border border-[#FAF7F2]/20 bg-[#3A2218] px-4 py-3.5 text-white placeholder:text-white/40 focus:border-[#D4B08C] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs uppercase tracking-[0.18em] text-[#D4B08C] mb-2">
                  Preferred Delivery / Pickup Date
                </label>
                <input
                  required
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full border border-[#FAF7F2]/20 bg-[#3A2218] px-4 py-3.5 text-white focus:border-[#D4B08C] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4">
                <p className="text-2xl">
                  Total: <span className="font-semibold text-[#D4B08C]">${total}</span>
                </p>
                <button
                  type="submit"
                  className="bg-[#FAF7F2] text-[#2B1810] px-10 py-4 text-xs font-semibold uppercase tracking-[0.22em] hover:bg-[#D4B08C] transition-colors cursor-pointer"
                >
                  Confirm Booking
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      <footer className="bg-[#1D100A] text-[#FAF7F2]/60 py-8 px-6 text-center text-xs tracking-widest uppercase">
        Velvet Cacao — Artisanal Chocolate Studio
      </footer>
    </div>
  );
}
