"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface MenuItem {
  id: string;
  name: string;
  nameAr?: string | null;
  nameEn?: string | null;
  available: boolean;
  stock: number | null;
  price?: number;
  description?: string | null;
  descriptionAr?: string | null;
  image?: string | null;
  ingredients?: string | null;
  sizes?: string | null;
  extras?: string | null;
}

interface Category {
  id: string;
  name: string;
  nameAr?: string | null;
  nameEn?: string | null;
  items: MenuItem[];
}

export default function KitchenMenuPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMenu = async () => {
      try {
        const res = await fetch("/api/admin/menu", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const cats = data.categories || [];
        setCategories(cats);
        if (cats.length > 0) setActiveCategory(cats[0].id);
      } catch (error) {
        console.error("Failed to load kitchen menu", error);
      } finally {
        setLoading(false);
      }
    };
    fetchMenu();
  }, []);

  const normalizedSearch = search.trim().toLowerCase();

  const filteredCategories = categories
    .map((cat) => ({
      ...cat,
      items: cat.items.filter((item) => {
        if (!normalizedSearch) return true;
        return (
          item.name.toLowerCase().includes(normalizedSearch) ||
          (item.description || "").toLowerCase().includes(normalizedSearch)
        );
      }),
    }))
    .filter((cat) => cat.items.length > 0);

  const displayCategories = activeCategory && !normalizedSearch
    ? filteredCategories.filter((c) => c.id === activeCategory)
    : filteredCategories;

  return (
    <div className="min-h-screen bg-[#FAF8F5]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
      `}</style>

      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-[#EAE6DF] bg-white/90 backdrop-blur-xl px-6 h-16 flex items-center justify-between shadow-sm">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 rounded-2xl border border-[#EAE6DF] bg-white px-4 py-2 text-sm font-bold text-[#1F1A17] transition-all hover:bg-[#F4ECE6] hover:border-[#7A3E1D] hover:text-[#7A3E1D]"
        >
          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>arrow_back</span>
          Back
        </button>

        <div style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          className="text-xl font-bold tracking-widest text-[#1F1A17] uppercase hidden sm:block">
          Kitchen Menu
        </div>

        {/* Search */}
        <div className="relative">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#9E968D]" style={{ fontSize: "18px" }}>search</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items..."
            className="pl-9 pr-4 py-2 rounded-2xl border border-[#EAE6DF] bg-[#F4ECE6] text-sm text-[#1F1A17] focus:outline-none focus:border-[#7A3E1D] w-48 sm:w-64"
          />
        </div>
      </header>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
        {/* Category Tabs */}
        {!loading && categories.length > 0 && !normalizedSearch && (
          <div className="flex gap-2 overflow-x-auto pb-2 mb-8 scrollbar-hide">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className="whitespace-nowrap px-5 py-2 rounded-full text-sm font-bold transition-all"
                style={{
                  background: activeCategory === cat.id ? "#7A3E1D" : "#EFECE6",
                  color: activeCategory === cat.id ? "#fff" : "#6E675F",
                }}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <span className="material-symbols-outlined animate-spin text-[#7A3E1D]" style={{ fontSize: "40px" }}>progress_activity</span>
          </div>
        ) : displayCategories.length === 0 ? (
          <div className="text-center py-20 text-[#9E968D]">
            <span className="material-symbols-outlined" style={{ fontSize: "48px" }}>search_off</span>
            <p className="mt-3 font-semibold">No items found</p>
          </div>
        ) : (
          <div className="space-y-10">
            {displayCategories.map((cat) => (
              <section key={cat.id}>
                {/* Category Header */}
                <div className="flex items-center gap-4 mb-5">
                  <h2 style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    className="text-2xl font-bold text-[#1F1A17]">
                    {cat.name}
                  </h2>
                  <span className="text-xs font-semibold text-[#9E968D] uppercase tracking-widest">
                    {cat.items.length} item{cat.items.length !== 1 ? "s" : ""}
                  </span>
                  <div className="flex-1 h-px bg-[#EAE6DF]" />
                </div>

                {/* Items Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {cat.items.map((item) => {
                    let parsedIngredients: string[] = [];
                    let parsedSizes: { name: string; extraPrice: number }[] = [];
                    let parsedExtras: { name: string; price?: number }[] = [];
                    try { if (item.ingredients) parsedIngredients = JSON.parse(item.ingredients); } catch {}
                    try { if (item.sizes) parsedSizes = JSON.parse(item.sizes); } catch {}
                    try { if (item.extras) parsedExtras = JSON.parse(item.extras); } catch {}

                    return (
                      <div
                        key={item.id}
                        className="bg-white rounded-3xl border border-[#EAE6DF] overflow-hidden shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5"
                        style={{ opacity: item.available ? 1 : 0.6 }}
                      >
                        {/* Item Image */}
                        {item.image ? (
                          <div className="w-full h-44 overflow-hidden bg-[#F4ECE6]">
                            <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="w-full h-28 bg-[#F4ECE6] flex items-center justify-center">
                            <span className="material-symbols-outlined text-[#B8860B]" style={{ fontSize: "40px" }}>restaurant</span>
                          </div>
                        )}

                        {/* Item Info */}
                        <div className="p-5 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-bold text-[#1F1A17] text-base leading-tight">{item.name}</h3>
                            <span className="shrink-0 font-bold text-[#7A3E1D] text-sm">
                              {item.price ? `${item.price.toLocaleString()} DZD` : "—"}
                            </span>
                          </div>

                          {item.description && (
                            <p className="text-sm text-[#6E675F] line-clamp-2 leading-relaxed">{item.description}</p>
                          )}

                          {/* Availability & Stock badges */}
                          <div className="flex flex-wrap gap-2">
                            <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold ${
                              item.available
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-red-50 text-red-600 border border-red-200"
                            }`}>
                              <span className="material-symbols-outlined" style={{ fontSize: "12px", fontVariationSettings: "'FILL' 1" }}>
                                {item.available ? "check_circle" : "cancel"}
                              </span>
                              {item.available ? "Available" : "Unavailable"}
                            </span>
                            {item.stock !== null && (
                              <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold bg-[#F4ECE6] text-[#7A3E1D] border border-[#E8D5C4]">
                                <span className="material-symbols-outlined" style={{ fontSize: "12px" }}>inventory_2</span>
                                {item.stock} left
                              </span>
                            )}
                          </div>

                          {/* Sizes */}
                          {parsedSizes.length > 0 && (
                            <div className="rounded-2xl border border-[#EAE6DF] bg-[#FAF8F5] p-3">
                              <p className="text-[10px] font-bold uppercase tracking-widest text-[#9E968D] mb-2">Sizes</p>
                              <div className="space-y-1">
                                {parsedSizes.map((size) => (
                                  <div key={size.name} className="flex items-center justify-between text-xs text-[#1F1A17]">
                                    <span className="font-medium">{size.name}</span>
                                    <span className="font-bold text-[#7A3E1D]">{size.extraPrice > 0 ? `+${size.extraPrice} DZD` : "Base"}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Extras */}
                          {parsedExtras.length > 0 && (
                            <div className="rounded-2xl border border-[#EAE6DF] bg-[#FAF8F5] p-3">
                              <p className="text-[10px] font-bold uppercase tracking-widest text-[#9E968D] mb-2">Extras</p>
                              <div className="flex flex-wrap gap-1">
                                {parsedExtras.map((extra) => (
                                  <span key={extra.name} className="rounded-full bg-[#F4ECE6] border border-[#E8D5C4] px-2 py-0.5 text-[11px] font-semibold text-[#7A3E1D]">
                                    {extra.name}{extra.price ? ` +${extra.price}` : ""}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Ingredients */}
                          {parsedIngredients.length > 0 && (
                            <div className="rounded-2xl border border-[#EAE6DF] bg-[#FAF8F5] p-3">
                              <p className="text-[10px] font-bold uppercase tracking-widest text-[#9E968D] mb-2">Ingredients</p>
                              <div className="flex flex-wrap gap-1">
                                {parsedIngredients.map((ing) => (
                                  <span key={ing} className="rounded-full bg-white border border-[#EAE6DF] px-2 py-0.5 text-[11px] text-[#6E675F]">
                                    {ing}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
