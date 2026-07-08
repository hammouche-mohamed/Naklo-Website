"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ThemeToggle from "@/components/shared/ThemeToggle";

interface MenuItem {
  id: string;
  name: string;
  available: boolean;
  stock: number | null;
  price?: number;
  description?: string | null;
  image?: string | null;
  ingredients?: string | null;
  sizes?: string | null;
}

interface Category {
  id: string;
  name: string;
  items: MenuItem[];
}

export default function KitchenMenuPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMenu = async () => {
      try {
        const res = await fetch("/api/admin/menu", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        setCategories(data.categories || []);
      } catch (error) {
        console.error("Failed to load kitchen menu", error);
      } finally {
        setLoading(false);
      }
    };
    fetchMenu();
  }, []);

  const normalizedSearch = search.trim().toLowerCase();

  const handleBack = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/kitchen/display");
    }
  };

  return (
    <div className="min-h-screen bg-background text-on-surface font-body-md">
      <header className="sticky top-0 z-50 border-b border-outline-variant bg-surface-container px-lg py-md">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-sm md:flex-row md:items-center md:justify-between">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 rounded-2xl border border-outline-variant bg-surface-container px-md py-sm text-sm font-bold transition-colors hover:bg-surface-container-high"
          >
            <span className="material-symbols-outlined">arrow_back</span>
            Back
          </button>
          <div className="flex flex-1 flex-col gap-2 md:flex-row md:items-center md:justify-center">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              placeholder="Search menu items..."
              className="min-w-0 w-full rounded-2xl border border-outline-variant bg-surface-container px-md py-sm text-sm text-on-surface focus:border-primary focus:outline-none md:max-w-[420px]"
            />
            <button
              type="button"
              onClick={() => setSearch(search.trim())}
              className="inline-flex items-center justify-center rounded-2xl bg-primary px-md py-sm text-sm font-bold text-on-primary transition-colors hover:bg-primary-hover"
            >
              <span className="material-symbols-outlined">search</span>
            </button>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-lg py-lg">
        <div className="mb-lg">
          <p className="text-sm uppercase tracking-[0.2em] text-on-surface-variant">Kitchen Menu</p>
          <h1 className="font-bold text-2xl text-on-surface">Full Menu</h1>
        </div>

        {categories.length > 0 && (
          <div className="mb-lg flex flex-wrap gap-2">
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => document.getElementById(category.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="rounded-full border border-outline-variant bg-surface-container px-md py-xs text-xs font-semibold text-on-surface transition-all hover:bg-surface-container-high"
              >
                {category.name}
              </button>
            ))}
          </div>
        )}
        <div className="mb-lg">
          <p className="text-sm uppercase tracking-[0.2em] text-on-surface-variant">Kitchen Menu</p>
          <h1 className="font-bold text-2xl text-on-surface">Full Menu</h1>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-outline-variant bg-surface-container p-lg text-center text-sm text-on-surface-variant">
            Loading menu...
          </div>
        ) : categories.length === 0 ? (
          <div className="rounded-3xl border border-outline-variant bg-surface-container p-lg text-center text-sm text-on-surface-variant">
            No menu categories found.
          </div>
        ) : (
          <div className="space-y-lg">
            {categories.map((cat) => (
              <section key={cat.id} id={cat.id} className="rounded-3xl border border-outline-variant bg-surface-container p-lg">
                <div className="flex flex-col gap-sm md:flex-row md:items-center md:justify-between mb-md">
                  <div>
                    <h2 className="font-bold text-on-surface">{cat.name}</h2>
                    <p className="text-xs text-on-surface-variant mt-1">{cat.items.length} item{cat.items.length === 1 ? "" : "s"}</p>
                  </div>
                  <span className="text-xs uppercase tracking-[0.24em] text-on-surface-variant">Category</span>
                </div>

                <div className="space-y-lg">
                  {cat.items
                    .filter((item) => {
                      if (!normalizedSearch) return true;
                      return (
                        item.name.toLowerCase().includes(normalizedSearch) ||
                        (item.description || "").toLowerCase().includes(normalizedSearch)
                      );
                    })
                    .map((item) => {
                      let parsedIngredients: string[] = [];
                      let parsedSizes: { name: string; extraPrice: number }[] = [];
                      try {
                        if (item.ingredients) parsedIngredients = JSON.parse(item.ingredients);
                      } catch {
                        parsedIngredients = [];
                      }
                      try {
                        if (item.sizes) parsedSizes = JSON.parse(item.sizes);
                      } catch {
                        parsedSizes = [];
                      }

                      return (
                        <div key={item.id} className="rounded-3xl border border-outline-variant bg-background p-lg shadow-sm">
                          <div className="grid gap-sm md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                            <div className="flex items-start gap-md">
                              {item.image && (
                                <div className="w-24 h-24 overflow-hidden rounded-3xl bg-surface-container-low">
                                  <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                </div>
                              )}
                              <div className="min-w-0 space-y-2">
                                <div className="flex items-center justify-between gap-sm">
                                  <p className="font-semibold text-on-surface text-lg truncate">{item.name}</p>
                                  <span className="text-sm font-bold text-on-surface">{item.price ? `${item.price} DZD` : "N/A"}</span>
                                </div>
                                {item.description && (
                                  <p className="text-sm text-on-surface-variant line-clamp-3">{item.description}</p>
                                )}
                                <div className="flex flex-wrap gap-2">
                                  <span className="rounded-full bg-surface-container p-xs text-xs text-on-surface-variant">
                                    {item.stock === null ? "Unlimited" : `${item.stock} left`}
                                  </span>
                                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.available ? "bg-emerald-500/10 text-emerald-300" : "bg-slate-700/70 text-slate-400"}`}>
                                    {item.available ? "Available" : "Unavailable"}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="space-y-2 text-right">
                              {parsedSizes.length > 0 && (
                                <div className="rounded-2xl border border-outline-variant bg-surface-container p-md text-left">
                                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-on-surface-variant mb-2">Sizes</p>
                                  <div className="space-y-1 text-sm text-on-surface">
                                    {parsedSizes.map((size) => (
                                      <div key={size.name} className="flex items-center justify-between gap-2">
                                        <span>{size.name}</span>
                                        <span>{size.extraPrice > 0 ? `+ ${size.extraPrice} DZD` : "Standard"}</span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {parsedIngredients.length > 0 && (
                                <div className="rounded-2xl border border-outline-variant bg-surface-container p-md text-left">
                                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-on-surface-variant mb-2">Ingredients</p>
                                  <ul className="list-disc list-inside text-sm text-on-surface-variant space-y-1">
                                    {parsedIngredients.map((ingredient) => (
                                      <li key={ingredient}>{ingredient}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
