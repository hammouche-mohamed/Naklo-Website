"use client";

import { useState, useEffect, useRef } from "react";
import { useLanguage } from "@/lib/LanguageContext";
import { t } from "@/lib/translations";

interface Ingredient {
  name: string;
  price?: number; // Optional price for supplements (e.g., extra cheese +50 DZD)
}

interface Size {
  name: string;
  extraPrice: number;
}

interface CustomFilter {
  id: string;
  label: string;
  icon: string;
}

interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  available: boolean;
  stock: number | null;
  description: string | null;
  image: string | null;
  ingredients?: string | null;
  extras?: string | null;
  sizes?: string | null;
  tags?: string | null;
}

interface Category {
  id: string;
  name: string;
  items: MenuItem[];
}

export default function MenuManagerPage() {
  const { lang } = useLanguage();
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [showNewItemModal, setShowNewItemModal] = useState(false);
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  
  // New Item inputs
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [editImageUploading, setEditImageUploading] = useState(false);
  const [stock, setStock] = useState<string>("");
  const [available, setAvailable] = useState(true);

  // New Item Ingredients & Extras & Sizes
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [newIngName, setNewIngName] = useState("");
  const [newIngPrice, setNewIngPrice] = useState("");
  const [extras, setExtras] = useState<Ingredient[]>([]);
  const [newExtraName, setNewExtraName] = useState("");
  const [newExtraPrice, setNewExtraPrice] = useState("");
  const [sizes, setSizes] = useState<Size[]>([]);
  const [newSizeName, setNewSizeName] = useState("");
  const [newSizePrice, setNewSizePrice] = useState("");

  // Tags / Filters for new item
  const [newItemTags, setNewItemTags] = useState<string[]>([]);

  // Available custom filters from restaurant settings
  const [availableFilters, setAvailableFilters] = useState<CustomFilter[]>([]);

  // New Category input
  const [newCatName, setNewCatName] = useState("");

  // Edit Item Modal State
  const [editItem, setEditItem] = useState<MenuItem | null>(null);
  
  // Edit Item Ingredients & Extras & Sizes
  const [editIngredients, setEditIngredients] = useState<Ingredient[]>([]);
  const [editNewIngName, setEditNewIngName] = useState("");
  const [editNewIngPrice, setEditNewIngPrice] = useState("");
  const [editExtras, setEditExtras] = useState<Ingredient[]>([]);
  const [editNewExtraName, setEditNewExtraName] = useState("");
  const [editNewExtraPrice, setEditNewExtraPrice] = useState("");
  const [editSizes, setEditSizes] = useState<Size[]>([]);
  const [editNewSizeName, setEditNewSizeName] = useState("");
  const [editNewSizePrice, setEditNewSizePrice] = useState("");
  const [editItemTags, setEditItemTags] = useState<string[]>([]);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [catToDelete, setCatToDelete] = useState<string | null>(null);
  
  const [isLoading, setIsLoading] = useState(true);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const handleImageUpload = (file: File, mode: "new" | "edit") => {
    if (mode === "new") setImageUploading(true);
    else setEditImageUploading(true);
    try {
      if (file.size > 5 * 1024 * 1024) {
        showToast("❌ File too large. Max 5 MB.");
        if (mode === "new") setImageUploading(false);
        else setEditImageUploading(false);
        return;
      }

      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onloadend = () => {
        const base64data = reader.result as string;
        if (mode === "new") {
          setImageUrl(base64data);
          setImageUploading(false);
        } else {
          setEditItem((prev) => prev ? { ...prev, image: base64data } : prev);
          setEditImageUploading(false);
        }
      };
      reader.onerror = () => {
        showToast("❌ Failed to read file");
        if (mode === "new") setImageUploading(false);
        else setEditImageUploading(false);
      };
    } catch {
      showToast("❌ Upload error");
      if (mode === "new") setImageUploading(false);
      else setEditImageUploading(false);
    }
  };

  const fetchFilters = async () => {
    try {
      const res = await fetch("/api/admin/settings", { credentials: "same-origin", cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.restaurant?.settings?.customFilters) {
          try {
            const parsed = JSON.parse(data.restaurant.settings.customFilters);
            if (Array.isArray(parsed)) setAvailableFilters(parsed);
          } catch {}
        }
      }
    } catch {}
  };

  const fetchMenu = async () => {
    try {
      const res = await fetch("/api/admin/menu");
      if (res.ok) {
        const data = await res.json();
        const fetchedCategories = data.categories || [];
        
        // Add "All" category that shows all items
        const allItems = fetchedCategories.flatMap((c: Category) => c.items);
        const categoriesWithAll = [
          { id: "all", name: "All", items: allItems },
          ...fetchedCategories,
        ];
        
        setCategories(categoriesWithAll);
        
        // Set "All" as default if no active category
        if (!activeCategory && categoriesWithAll.length > 0) {
          setActiveCategory("all");
        }
      }
    } catch {}
    setIsLoading(false);
  };

  useEffect(() => {
    fetchMenu();
    fetchFilters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When editItem is opened, parse its ingredients & sizes
  useEffect(() => {
    if (editItem) {
      let parsedIngs: Ingredient[] = [];
      try { if (editItem.ingredients) parsedIngs = JSON.parse(editItem.ingredients); } catch {}
      setEditIngredients(parsedIngs);

      let parsedExtras: Ingredient[] = [];
      try { if (editItem.extras) parsedExtras = JSON.parse(editItem.extras); } catch {}
      setEditExtras(parsedExtras);

      let parsedSizes: Size[] = [];
      try { if (editItem.sizes) parsedSizes = JSON.parse(editItem.sizes); } catch {}
      setEditSizes(parsedSizes);
      // Parse tags
      let parsedTags: string[] = [];
      try { if (editItem.tags) parsedTags = JSON.parse(editItem.tags); } catch {}
      setEditItemTags(parsedTags);
    } else {
      setEditIngredients([]);
      setEditSizes([]);
      setEditItemTags([]);
    }
  }, [editItem]);

  // Keep details panel fresh when categories reload
  const liveSelectedItem = selectedItem
    ? categories.flatMap((c) => c.items).find((i) => i.id === selectedItem.id) ?? null
    : null;

  const activeCategoryData = categories.find((c) => c.id === activeCategory);
  const items = activeCategoryData?.items || [];

  // Filter items based on search query
  const filteredItems = items.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleToggleAvailable = async (item: MenuItem) => {
    try {
      const res = await fetch(`/api/admin/menu/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ available: !item.available }),
      });
      if (res.ok) {
        showToast(`Availability updated for ${item.name}`);
        fetchMenu();
      }
    } catch {
      showToast("❌ Error updating item");
    }
  };

  const handleUpdateStock = async (item: MenuItem, newStock: number | null) => {
    try {
      const res = await fetch(`/api/admin/menu/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: newStock }),
      });
      if (res.ok) {
        showToast(`Stock updated for ${item.name}`);
        fetchMenu();
      }
    } catch {
      showToast("❌ Error updating stock");
    }
  };

  const handleDeleteClick = (id: string) => {
    setItemToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const handleDeleteCategoryClick = (id: string) => {
    setCatToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (itemToDelete) {
      setDeleteConfirmOpen(false);
      try {
        const res = await fetch(`/api/admin/menu/items/${itemToDelete}`, {
          method: "DELETE",
        });
        if (res.ok) {
          setSelectedItem(null);
          showToast("Item removed from menu");
          fetchMenu();
        }
      } catch {
        showToast("❌ Error deleting item");
      } finally {
        setItemToDelete(null);
      }
    } else if (catToDelete) {
      setDeleteConfirmOpen(false);
      try {
        const res = await fetch(`/api/admin/menu/categories?id=${catToDelete}`, {
          method: "DELETE",
        });
        if (res.ok) {
          setSelectedItem(null);
          showToast("Category deleted with all its dishes");
          fetchMenu();
        } else {
          const err = await res.json().catch(() => ({}));
          showToast(`❌ ${err.error || "Failed to delete category"}`);
        }
      } catch {
        showToast("❌ Error deleting category");
      } finally {
        setCatToDelete(null);
      }
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !price || !activeCategory) return;
    try {
      const res = await fetch("/api/admin/menu/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          price: parseInt(price),
          description: description || null,
          image: imageUrl || null,
          categoryId: activeCategory,
          available,
          stock: stock ? parseInt(stock) : null,
          ingredients,
          extras,
          sizes,
          tags: newItemTags,
        }),
      });

      if (res.ok) {
        showToast(`✅ "${name}" added to menu!`);
        setShowNewItemModal(false);
        setName("");
        setPrice("");
        setDescription("");
        setImageUrl("");
        setStock("");
        setAvailable(true);
        setIngredients([]);
        setSizes([]);
        setNewItemTags([]);
        fetchMenu();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(`❌ ${err.error || "Failed to add item"}`);
      }
    } catch (e: any) {
      showToast(`❌ ${e?.message || "Network error"}`);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    try {
      const res = await fetch(`/api/admin/menu/items/${editItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editItem.name,
          price: editItem.price,
          description: editItem.description,
          image: editItem.image,
          categoryId: editItem.categoryId,
          available: editItem.available,
          stock: editItem.stock,
          ingredients: editIngredients,
          extras: editExtras,
          sizes: editSizes,
          tags: editItemTags,
        }),
      });

      if (res.ok) {
        showToast("✅ Item updated!");
        setEditItem(null);
        fetchMenu();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(`❌ ${err.error || "Failed to update item"}`);
      }
    } catch (e: any) {
      showToast(`❌ ${e?.message || "Network error"}`);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      const res = await fetch("/api/admin/menu/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCatName }),
      });
      if (res.ok) {
        showToast(`Category "${newCatName}" created!`);
        setNewCatName("");
        fetchMenu();
      } else {
        showToast("❌ Failed to create category");
      }
    } catch {
      showToast("❌ Network error");
    }
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>progress_activity</span>
      </div>
    );
  }

  return (
    <div className="h-full flex gap-xl relative overflow-hidden pr-sm">
      <div className="flex-1 flex flex-col min-w-0">
        <div className="mb-xl flex justify-between items-end">
          <div>
            <h1 className="text-display-sm font-bold text-on-background">{t(lang, "menuManagerTitle")}</h1>
            <p className="text-body-md mt-xs text-on-surface-variant">{t(lang, "menuManagerDesc")}</p>
          </div>
          <div className="flex gap-sm items-center">
            <div className="relative">
              <span className="material-symbols-outlined absolute left-sm top-1/2 -translate-y-1/2 text-on-surface-variant" style={{ fontSize: "18px" }}>search</span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(lang, "searchDishes")}
                className="pl-10 pr-sm py-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm w-64"
              />
            </div>
            <button onClick={() => setShowCategoriesModal(true)}
              className="px-md py-sm rounded-xl font-bold bg-surface-container-high border border-outline-variant text-sm transition-all hover:bg-surface-container active:scale-95 text-on-surface">
              {t(lang, "editCategories")}
            </button>
            <button onClick={() => {
              setIngredients([]);
              setSizes([]);
              setShowNewItemModal(true);
            }}
              className="px-lg py-sm rounded-xl font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-md flex items-center gap-xs"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span> {t(lang, "addItem")}
            </button>
          </div>
        </div>

        {/* Category horizontal scrolling bar */}
        <div className="flex gap-sm border-b border-outline-variant pb-md mb-lg overflow-x-auto hide-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className="px-md py-sm rounded-full font-bold text-sm transition-all relative whitespace-nowrap"
              style={{
                backgroundColor: activeCategory === cat.id ? "rgba(158,61,0,0.08)" : "transparent",
                color: activeCategory === cat.id ? "var(--color-primary)" : "var(--color-on-surface-variant)",
              }}>
              {cat.name}
            </button>
          ))}
          {categories.length === 0 && (
            <p className="text-sm text-on-surface-variant italic">{t(lang, "noCategories")}</p>
          )}
        </div>

        {/* Items Grid */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-md">
          {filteredItems.map((item) => (
            <div key={item.id}
              onClick={() => setSelectedItem(item)}
              className={`rounded-3xl p-md border-2 transition-all cursor-pointer flex flex-col justify-between hover:shadow-md ${
                selectedItem?.id === item.id ? "border-primary bg-surface-container-low" : "border-outline-variant bg-surface-container-lowest"
              }`}
              style={{ height: "200px" }}>
              <div className="flex gap-md">
                {item.image ? (
                  <img src={item.image} alt={item.name} className="w-16 h-16 rounded-2xl object-cover flex-shrink-0" />
                ) : (
                  <div className="w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: "var(--color-surface-container)" }}>
                    <span className="material-symbols-outlined text-on-surface-variant opacity-40">restaurant</span>
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="font-bold text-on-surface text-base truncate">{item.name}</h3>
                  <p className="font-price-display font-bold text-primary text-sm mt-1">{item.price.toLocaleString()} DZD</p>
                  <p className="text-xs text-on-surface-variant line-clamp-2 mt-xs leading-normal">{item.description || "No description"}</p>
                </div>
              </div>
              
              <div className="flex justify-between items-center mt-sm pt-sm border-t border-outline-variant/50" onClick={(e) => e.stopPropagation()}>
                <span className="text-xs font-bold text-on-surface-variant uppercase">Available</span>
                <button
                  onClick={() => handleToggleAvailable(item)}
                  className="w-12 h-6 rounded-full relative transition-all"
                  style={{ backgroundColor: item.available ? "var(--color-primary)" : "var(--color-surface-container-high)" }}>
                  <div className="absolute top-[3px] w-[18px] h-[18px] rounded-full bg-white transition-all shadow-sm"
                    style={{ left: item.available ? "calc(100% - 21px)" : "3px" }} />
                </button>
              </div>
            </div>
          ))}
          {activeCategory && items.length === 0 && (
            <div className="col-span-full flex flex-col items-center justify-center py-2xl text-on-surface-variant">
              <span className="material-symbols-outlined mb-md" style={{ fontSize: "48px" }}>restaurant_menu</span>
              <p className="font-bold">No dishes in this category</p>
              <button onClick={() => setShowNewItemModal(true)} className="mt-sm text-xs font-bold hover:underline" style={{ color: "var(--color-primary)" }}>
                Add first dish →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Selected Item Detail Panel (Right Sidebar) */}
      {liveSelectedItem && (
        <div className="w-[300px] bg-surface-container-lowest border-l border-outline-variant p-lg flex flex-col justify-between h-full animate-slide-in overflow-y-auto custom-scrollbar">
          <div className="space-y-lg">
            <div className="flex justify-between items-start">
              <h2 className="font-bold text-xl text-on-surface">Dish Details</h2>
              <button onClick={() => setSelectedItem(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container">
                <span className="material-symbols-outlined text-on-surface-variant">close</span>
              </button>
            </div>
            {liveSelectedItem.image ? (
              <img src={liveSelectedItem.image} alt={liveSelectedItem.name} className="w-full h-40 rounded-2xl object-cover" />
            ) : (
              <div className="w-full h-40 rounded-2xl flex items-center justify-center" style={{ backgroundColor: "var(--color-surface-container)" }}>
                <span className="material-symbols-outlined text-4xl text-on-surface-variant opacity-30">restaurant</span>
              </div>
            )}
            <div>
              <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Name</p>
              <p className="font-bold text-lg mt-1 text-on-surface">{liveSelectedItem.name}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Price</p>
              <p className="font-price-display font-bold text-xl mt-1 text-primary">{liveSelectedItem.price.toLocaleString()} DZD</p>
            </div>
            <div>
              <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Description</p>
              <p className="text-sm mt-1 text-on-surface leading-relaxed">{liveSelectedItem.description || "No description provided."}</p>
            </div>

            {/* Supplements Display */}
            <div>
              <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-2">Supplements</p>
              <div className="flex flex-wrap gap-xs">
                {(() => {
                  let ings: Ingredient[] = [];
                  try { if (liveSelectedItem.ingredients) ings = JSON.parse(liveSelectedItem.ingredients); } catch {}
                  return ings.length > 0 ? (
                    ings.map((ing, i) => (
                      <span key={i} className="px-sm py-[2px] rounded-full text-xs font-bold bg-surface-container text-on-surface border border-outline-variant">
                        {ing.name}
                        {ing.price !== undefined && <span className="text-primary ml-1">(+{ing.price} DZD)</span>}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-on-surface-variant italic">None</span>
                  );
                })()}
              </div>
            </div>

            {/* Sizes Display */}
            <div>
              <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-2">Sizes & Variations</p>
              <div className="space-y-xs">
                {(() => {
                  let szs: Size[] = [];
                  try { if (liveSelectedItem.sizes) szs = JSON.parse(liveSelectedItem.sizes); } catch {}
                  return szs.length > 0 ? (
                    szs.map((sz, i) => (
                      <div key={i} className="flex justify-between items-center text-xs bg-surface-container p-sm rounded-xl">
                        <span className="font-bold">{sz.name}</span>
                        <span className="font-mono text-primary font-bold">+{sz.extraPrice.toLocaleString()} DZD</span>
                      </div>
                    ))
                  ) : (
                    <span className="text-xs text-on-surface-variant italic">None (Standard only)</span>
                  );
                })()}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-2">Track Stock</p>
              <div className="flex items-center gap-md">
                <button
                  onClick={() => handleUpdateStock(liveSelectedItem, liveSelectedItem.stock === null ? 10 : null)}
                  className="px-sm py-xs rounded-lg text-xs font-bold border transition-colors hover:bg-surface-container text-on-surface"
                  style={{ borderColor: "var(--color-outline-variant)" }}>
                  {liveSelectedItem.stock === null ? "Enable Tracker" : "Disable Tracker"}
                </button>
                {liveSelectedItem.stock !== null && (
                  <input type="number" value={liveSelectedItem.stock}
                    onChange={(e) => handleUpdateStock(liveSelectedItem, parseInt(e.target.value) || 0)}
                    className="w-16 p-xs text-center font-mono font-bold rounded-lg border border-outline-variant bg-surface-container-low" />
                )}
              </div>
            </div>
          </div>

          <div className="flex gap-sm pt-md mt-lg border-t border-outline-variant">
            <button onClick={() => handleDeleteClick(liveSelectedItem.id)}
              className="flex-1 py-sm rounded-xl font-bold border hover:bg-red-50 transition-colors"
              style={{ color: "var(--color-error)", borderColor: "var(--color-error)" }}>
              Delete
            </button>
            <button onClick={() => setEditItem(liveSelectedItem)}
              className="flex-1 py-sm rounded-xl font-bold text-white transition-all hover:opacity-90"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
              Edit
            </button>
          </div>
        </div>
      )}

      {/* New Item Modal */}
      {showNewItemModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-md overflow-hidden">
          <form onSubmit={handleAddItem} className="bg-background w-[640px] max-w-[94vw] rounded-3xl p-xl shadow-2xl relative max-h-[90vh] overflow-y-auto custom-scrollbar">
            <h2 className="font-display-md text-2xl font-bold mb-md">Add Menu Item</h2>
            <div className="space-y-md mb-xl">
              <div>
                <label className="block text-sm font-bold text-on-surface-variant mb-1">Name</label>
                <input required type="text" value={name} onChange={(e) => setName(e.target.value)}
                  className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
              </div>
              <div className="grid grid-cols-2 gap-sm">
                <div>
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">Price (DZD)</label>
                  <input required type="number" value={price} onChange={(e) => setPrice(e.target.value)}
                    className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">Stock (Leave blank for unlimited)</label>
                  <input type="number" value={stock} onChange={(e) => setStock(e.target.value)}
                    className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-on-surface-variant mb-1">Category</label>
                <select value={activeCategory} onChange={(e) => setActiveCategory(e.target.value)}
                  className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary">
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-on-surface-variant mb-1">Description</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3}
                  className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary resize-none" />
              </div>
              <div className="flex items-center gap-md">
                <div className="flex-1">
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">Image</label>
                  <p className="text-xs text-on-surface-variant">Click to upload/change image (max 5 MB).</p>
                </div>
                {/* Hidden file input */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImageUpload(f, "new");
                  }}
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="relative w-24 h-24 rounded-2xl border-2 border-dashed cursor-pointer transition-all hover:border-primary group flex items-center justify-center overflow-hidden flex-shrink-0"
                  style={{
                    borderColor: "var(--color-outline-variant)",
                    backgroundColor: "var(--color-surface-container-lowest)",
                  }}
                >
                  {imageUploading ? (
                    <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "24px" }}>progress_activity</span>
                  ) : (
                    <>
                      <img
                        src={imageUrl || "/missing-pic.png"}
                        alt=""
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = "/missing-pic.png";
                        }}
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="material-symbols-outlined text-white text-2xl">add</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Add Supplements Section */}
              <div className="pt-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                <label className="block text-sm font-bold text-on-surface mb-1">Ingredients (included by default)</label>
                <div className="grid grid-cols-2 gap-sm mb-sm">
                  <input
                    type="text"
                    value={newIngName}
                    onChange={(e) => setNewIngName(e.target.value)}
                    placeholder="e.g. Lettuce"
                    className="p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newIngName.trim()) {
                        setIngredients([...ingredients, { name: newIngName.trim() }]);
                        setNewIngName("");
                      }
                    }}
                    className="px-md py-sm rounded-xl font-bold bg-primary text-white text-xs transition-all active:scale-95 hover:opacity-90"
                  >
                    Add Ingredient
                  </button>
                </div>
                <div className="flex flex-wrap gap-xs">
                  {ingredients.map((ing, i) => (
                    <span
                      key={i}
                      className="flex items-center gap-xs px-sm py-[4px] rounded-full text-xs font-bold bg-surface-container-high text-on-surface border border-outline-variant"
                    >
                      {ing.name}
                      <button
                        type="button"
                        onClick={() => setIngredients(ingredients.filter((_, idx) => idx !== i))}
                        className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-surface-container-highest text-on-surface-variant"
                      >
                        <span className="material-symbols-outlined text-[12px]">close</span>
                      </button>
                    </span>
                  ))}
                  {ingredients.length === 0 && (
                    <p className="text-xs text-on-surface-variant italic">No default ingredients added yet.</p>
                  )}
                </div>
              </div>

              <div className="pt-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                <label className="block text-sm font-bold text-on-surface mb-1">Optional Extras / Accompaniments</label>
                <div className="grid grid-cols-2 gap-sm mb-sm">
                  <input
                    type="text"
                    value={newExtraName}
                    onChange={(e) => setNewExtraName(e.target.value)}
                    placeholder="e.g. Extra Cheese"
                    className="p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm"
                  />
                  <div className="flex gap-sm">
                    <input
                      type="number"
                      value={newExtraPrice}
                      onChange={(e) => setNewExtraPrice(e.target.value)}
                      placeholder="Price DZD"
                      className="flex-1 p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newExtraName.trim()) {
                          const price = newExtraPrice ? parseInt(newExtraPrice) : undefined;
                          setExtras([...extras, { name: newExtraName.trim(), price }]);
                          setNewExtraName("");
                          setNewExtraPrice("");
                        }
                      }}
                      className="px-md py-sm rounded-xl font-bold bg-primary text-white text-xs transition-all active:scale-95 hover:opacity-90"
                    >
                      Add Extra
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-xs">
                  {extras.map((extra, i) => (
                    <span
                      key={i}
                      className="flex items-center gap-xs px-sm py-[4px] rounded-full text-xs font-bold bg-surface-container-high text-on-surface border border-outline-variant"
                    >
                      {extra.name}
                      {extra.price !== undefined && <span className="text-primary">(+{extra.price} DZD)</span>}
                      <button
                        type="button"
                        onClick={() => setExtras(extras.filter((_, idx) => idx !== i))}
                        className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-surface-container-highest text-on-surface-variant"
                      >
                        <span className="material-symbols-outlined text-[12px]">close</span>
                      </button>
                    </span>
                  ))}
                  {extras.length === 0 && (
                    <p className="text-xs text-on-surface-variant italic">No optional extras added yet.</p>
                  )}
                </div>
              </div>

              {/* Add Sizes Section */}
              <div className="pt-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                <label className="block text-sm font-bold text-on-surface mb-1">Sizes & Variations</label>
                <div className="grid grid-cols-2 gap-sm mb-sm">
                  <input
                    type="text"
                    value={newSizeName}
                    onChange={(e) => setNewSizeName(e.target.value)}
                    placeholder="e.g. Large"
                    className="p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm"
                  />
                  <div className="flex gap-sm">
                    <input
                      type="number"
                      value={newSizePrice}
                      onChange={(e) => setNewSizePrice(e.target.value)}
                      placeholder="Extra DZD"
                      className="flex-1 p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newSizeName.trim()) {
                          const extraPrice = parseInt(newSizePrice) || 0;
                          setSizes([...sizes, { name: newSizeName.trim(), extraPrice }]);
                          setNewSizeName("");
                          setNewSizePrice("");
                        }
                      }}
                      className="px-md py-sm rounded-xl font-bold bg-primary text-white text-xs transition-all active:scale-95 hover:opacity-90"
                    >
                      Add
                    </button>
                  </div>
                </div>
                <div className="space-y-xs">
                  {sizes.map((sz, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between px-md py-xs rounded-xl bg-surface-container-low border border-outline-variant text-xs"
                    >
                      <span className="font-bold text-on-surface">{sz.name}</span>
                      <div className="flex items-center gap-sm">
                        <span className="font-mono text-primary font-bold">+{sz.extraPrice.toLocaleString()} DZD</span>
                        <button
                          type="button"
                          onClick={() => setSizes(sizes.filter((_, idx) => idx !== i))}
                          className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-surface-container-highest text-error"
                        >
                          <span className="material-symbols-outlined text-[14px]">delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                  {sizes.length === 0 && (
                    <p className="text-xs text-on-surface-variant italic">No custom sizes (standard price applies).</p>
                  )}
                </div>
              </div>

              {/* Tags / Filters Section */}
              {availableFilters.length > 0 && (
                <div className="pt-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                  <label className="block text-sm font-bold text-on-surface mb-1">Filters / Tags</label>
                  <p className="text-xs text-on-surface-variant mb-sm">Select which filters apply to this dish. Customers will use these to filter the menu.</p>
                  <div className="flex flex-wrap gap-sm">
                    {availableFilters.map((filter) => {
                      const isActive = newItemTags.includes(filter.id);
                      return (
                        <button
                          key={filter.id}
                          type="button"
                          onClick={() => setNewItemTags(prev => isActive ? prev.filter(t => t !== filter.id) : [...prev, filter.id])}
                          className="flex items-center gap-xs px-md py-sm rounded-full text-xs font-bold border transition-all"
                          style={{
                            backgroundColor: isActive ? "rgba(158,61,0,0.08)" : "var(--color-surface-container-lowest)",
                            borderColor: isActive ? "var(--color-primary)" : "var(--color-outline-variant)",
                            color: isActive ? "var(--color-primary)" : "var(--color-on-surface-variant)",
                          }}
                        >
                          <span>{filter.icon}</span>
                          {filter.label}
                          {isActive && <span className="material-symbols-outlined text-[12px]">check</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div className="flex gap-sm">
              <button type="button" onClick={() => setShowNewItemModal(false)}
                className="flex-1 py-md rounded-2xl border border-outline-variant hover:bg-surface-container font-bold transition-colors">
                Cancel
              </button>
              <button type="submit"
                className="flex-1 py-md rounded-2xl font-bold text-white transition-all hover:opacity-90"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                Add Item
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Item Modal */}
      {editItem && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-md overflow-hidden">
          <form onSubmit={handleSaveEdit} className="bg-background w-[640px] max-w-[94vw] rounded-3xl p-xl shadow-2xl relative max-h-[90vh] overflow-y-auto custom-scrollbar">
            <h2 className="font-display-md text-2xl font-bold mb-md">Edit Item</h2>
            <div className="space-y-md mb-xl">
              <div>
                <label className="block text-sm font-bold text-on-surface-variant mb-1">Name</label>
                <input required type="text" value={editItem.name} onChange={(e) => setEditItem({ ...editItem, name: e.target.value })}
                  className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
              </div>
              <div className="grid grid-cols-2 gap-sm">
                <div>
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">Price (DZD)</label>
                  <input required type="number" value={editItem.price} onChange={(e) => setEditItem({ ...editItem, price: parseInt(e.target.value) || 0 })}
                    className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">Stock</label>
                  <input type="number" value={editItem.stock ?? ""} onChange={(e) => setEditItem({ ...editItem, stock: e.target.value ? parseInt(e.target.value) : null })}
                    className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-on-surface-variant mb-1">Category</label>
                <select value={editItem.categoryId} onChange={(e) => setEditItem({ ...editItem, categoryId: e.target.value })}
                  className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary">
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-on-surface-variant mb-1">Description</label>
                <textarea value={editItem.description ?? ""} onChange={(e) => setEditItem({ ...editItem, description: e.target.value })} rows={3}
                  className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary resize-none" />
              </div>
              <div className="flex items-center gap-md">
                <div className="flex-1">
                  <label className="block text-sm font-bold text-on-surface-variant mb-1">Image</label>
                  <p className="text-xs text-on-surface-variant">Click to upload/change image (max 5 MB).</p>
                </div>
                {/* Hidden file input */}
                <input
                  ref={editFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImageUpload(f, "edit");
                  }}
                />
                <div
                  onClick={() => editFileInputRef.current?.click()}
                  className="relative w-24 h-24 rounded-2xl border-2 border-dashed cursor-pointer transition-all hover:border-primary group flex items-center justify-center overflow-hidden flex-shrink-0"
                  style={{
                    borderColor: "var(--color-outline-variant)",
                    backgroundColor: "var(--color-surface-container-lowest)",
                  }}
                >
                  {editImageUploading ? (
                    <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "24px" }}>progress_activity</span>
                  ) : (
                    <>
                      <img
                        src={editItem.image || "/missing-pic.png"}
                        alt=""
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = "/missing-pic.png";
                        }}
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="material-symbols-outlined text-white text-2xl">add</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Edit Supplements Section */}
              <div className="pt-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                <label className="block text-sm font-bold text-on-surface mb-1">Supplements & Extras</label>
                <div className="grid grid-cols-2 gap-sm mb-sm">
                  <input
                    type="text"
                    value={editNewIngName}
                    onChange={(e) => setEditNewIngName(e.target.value)}
                    placeholder="e.g. Tomato"
                    className="p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm"
                  />
                  <div className="flex gap-sm">
                    <input
                      type="number"
                      value={editNewIngPrice}
                      onChange={(e) => setEditNewIngPrice(e.target.value)}
                      placeholder="Extra DZD (optional)"
                      className="flex-1 p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (editNewIngName.trim()) {
                          const price = editNewIngPrice ? parseInt(editNewIngPrice) : undefined;
                          setEditIngredients([...editIngredients, { name: editNewIngName.trim(), price }]);
                          setEditNewIngName("");
                          setEditNewIngPrice("");
                        }
                      }}
                      className="px-md py-sm rounded-xl font-bold bg-primary text-white text-xs transition-all active:scale-95 hover:opacity-90"
                    >
                      Add
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-xs">
                  {editIngredients.map((ing, i) => (
                    <span
                      key={i}
                      className="flex items-center gap-xs px-sm py-[4px] rounded-full text-xs font-bold bg-surface-container-high text-on-surface border border-outline-variant"
                    >
                      {ing.name}
                      {ing.price !== undefined && <span className="text-primary">(+{ing.price} DZD)</span>}
                      <button
                        type="button"
                        onClick={() => setEditIngredients(editIngredients.filter((_, idx) => idx !== i))}
                        className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-surface-container-highest text-on-surface-variant"
                      >
                        <span className="material-symbols-outlined text-[12px]">close</span>
                      </button>
                    </span>
                  ))}
                  {editIngredients.length === 0 && (
                    <p className="text-xs text-on-surface-variant italic">No ingredients added yet.</p>
                  )}
                </div>
              </div>

              {/* Edit Sizes Section */}
              <div className="pt-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                <label className="block text-sm font-bold text-on-surface mb-1">Sizes & Variations</label>
                <div className="grid grid-cols-2 gap-sm mb-sm">
                  <input
                    type="text"
                    value={editNewSizeName}
                    onChange={(e) => setEditNewSizeName(e.target.value)}
                    placeholder="e.g. Large"
                    className="p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm"
                  />
                  <div className="flex gap-sm">
                    <input
                      type="number"
                      value={editNewSizePrice}
                      onChange={(e) => setEditNewSizePrice(e.target.value)}
                      placeholder="Extra DZD"
                      className="flex-1 p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (editNewSizeName.trim()) {
                          const extraPrice = parseInt(editNewSizePrice) || 0;
                          setEditSizes([...editSizes, { name: editNewSizeName.trim(), extraPrice }]);
                          setEditNewSizeName("");
                          setEditNewSizePrice("");
                        }
                      }}
                      className="px-md py-sm rounded-xl font-bold bg-primary text-white text-xs transition-all active:scale-95 hover:opacity-90"
                    >
                      Add
                    </button>
                  </div>
                </div>
                <div className="space-y-xs">
                  {editSizes.map((sz, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between px-md py-xs rounded-xl bg-surface-container-low border border-outline-variant text-xs"
                    >
                      <span className="font-bold text-on-surface">{sz.name}</span>
                      <div className="flex items-center gap-sm">
                        <span className="font-mono text-primary font-bold">+{sz.extraPrice.toLocaleString()} DZD</span>
                        <button
                          type="button"
                          onClick={() => setEditSizes(editSizes.filter((_, idx) => idx !== i))}
                          className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-surface-container-highest text-error"
                        >
                          <span className="material-symbols-outlined text-[14px]">delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                  {editSizes.length === 0 && (
                    <p className="text-xs text-on-surface-variant italic">No custom sizes (standard price applies).</p>
                  )}
                </div>
              </div>

              {/* Edit Tags / Filters Section */}
              {availableFilters.length > 0 && (
                <div className="pt-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                  <label className="block text-sm font-bold text-on-surface mb-1">Filters / Tags</label>
                  <p className="text-xs text-on-surface-variant mb-sm">Select which filters apply to this dish.</p>
                  <div className="flex flex-wrap gap-sm">
                    {availableFilters.map((filter) => {
                      const isActive = editItemTags.includes(filter.id);
                      return (
                        <button
                          key={filter.id}
                          type="button"
                          onClick={() => setEditItemTags(prev => isActive ? prev.filter(t => t !== filter.id) : [...prev, filter.id])}
                          className="flex items-center gap-xs px-md py-sm rounded-full text-xs font-bold border transition-all"
                          style={{
                            backgroundColor: isActive ? "rgba(158,61,0,0.08)" : "var(--color-surface-container-lowest)",
                            borderColor: isActive ? "var(--color-primary)" : "var(--color-outline-variant)",
                            color: isActive ? "var(--color-primary)" : "var(--color-on-surface-variant)",
                          }}
                        >
                          <span>{filter.icon}</span>
                          {filter.label}
                          {isActive && <span className="material-symbols-outlined text-[12px]">check</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>
            <div className="flex gap-sm">
              <button type="button" onClick={() => setEditItem(null)}
                className="flex-1 py-md rounded-2xl border border-outline-variant hover:bg-surface-container font-bold transition-colors">
                Cancel
              </button>
              <button type="submit"
                className="flex-1 py-md rounded-2xl font-bold text-white transition-all hover:opacity-90"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Categories Management Modal */}
      {showCategoriesModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-md">
          <div className="bg-background w-[500px] max-w-[90vw] rounded-3xl p-xl shadow-2xl relative max-h-[80vh] overflow-y-auto custom-scrollbar">
            <div className="flex justify-between items-center mb-xl">
              <h2 className="font-display-md text-2xl font-bold">Manage Categories</h2>
              <button onClick={() => setShowCategoriesModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container">
                <span className="material-symbols-outlined text-on-surface-variant">close</span>
              </button>
            </div>

            {/* Add New Category */}
            <form onSubmit={handleAddCategory} className="mb-xl pb-xl" style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
              <label className="block text-sm font-bold text-on-surface-variant mb-1">Add New Category</label>
              <div className="flex gap-sm">
                <input
                  required
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="flex-1 p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary"
                  placeholder="e.g. Hot Drinks"
                />
                <button
                  type="submit"
                  className="px-lg py-sm rounded-xl font-bold text-white transition-all hover:opacity-90"
                  style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
                >
                  Add
                </button>
              </div>
            </form>

            {/* Categories List */}
            <div>
              <label className="block text-sm font-bold text-on-surface-variant mb-sm">Existing Categories</label>
              <div className="space-y-sm">
                {categories.filter(cat => cat.id !== "all").map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between p-sm rounded-xl bg-surface-container-low border border-outline-variant"
                  >
                    <div className="flex items-center gap-sm">
                      <span className="font-bold text-on-surface">{cat.name}</span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                        {cat.items.length} items
                      </span>
                    </div>
                    <button
                      onClick={() => handleDeleteCategoryClick(cat.id)}
                      className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-red-100 text-on-surface-variant hover:text-error transition-all"
                      title="Delete category"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>
                ))}
                {categories.filter(cat => cat.id !== "all").length === 0 && (
                  <p className="text-sm text-on-surface-variant italic text-center py-lg">No categories yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] animate-fade-up">
          <div className="px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            {toast}
          </div>
        </div>
      )}

      {deleteConfirmOpen && (
        <div className="fixed inset-0 w-full h-full z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-md">
          <div className="bg-background w-[440px] max-w-[90vw] rounded-3xl p-xl shadow-2xl relative animate-fade-up">
            <div className="flex items-center gap-md mb-md">
              <div className="w-10 h-10 rounded-full bg-error/10 flex items-center justify-center text-error">
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>warning</span>
              </div>
              <h3 className="font-bold text-xl text-on-surface">
                {itemToDelete ? "Delete Menu Item" : "Delete Category"}
              </h3>
            </div>
            <p className="text-body-md text-on-surface-variant mb-xl leading-relaxed">
              {itemToDelete 
                ? "Are you sure you want to delete this menu item? This action cannot be undone."
                : "Are you sure you want to delete this category? All dishes in this category will also be deleted. This action cannot be undone."
              }
            </p>
            <div className="flex gap-md">
              <button type="button" onClick={() => {
                setDeleteConfirmOpen(false);
                setItemToDelete(null);
                setCatToDelete(null);
              }}
                className="flex-1 py-md rounded-2xl border border-outline-variant hover:bg-surface-container font-bold transition-colors">
                Cancel
              </button>
              <button type="button" onClick={handleConfirmDelete}
                className="flex-1 py-md rounded-2xl bg-error text-white font-bold transition-opacity hover:opacity-90">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
