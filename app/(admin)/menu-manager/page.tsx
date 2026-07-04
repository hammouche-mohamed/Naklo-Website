"use client";

import { useState, useEffect, useRef } from "react";

interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  available: boolean;
  stock: number | null;
  description: string | null;
  image: string | null;
}

interface Category {
  id: string;
  name: string;
  items: MenuItem[];
}

export default function MenuManagerPage() {
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [showNewItemModal, setShowNewItemModal] = useState(false);
  const [showNewCatModal, setShowNewCatModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  
  // New Item inputs
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [stock, setStock] = useState<string>("");
  const [available, setAvailable] = useState(true);

  // New Category input
  const [newCatName, setNewCatName] = useState("");

  // Edit Item Modal State
  const [editItem, setEditItem] = useState<MenuItem | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  
  const [isLoading, setIsLoading] = useState(true);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const fetchMenu = async () => {
    try {
      const res = await fetch("/api/admin/menu");
      if (res.ok) {
        const data = await res.json();
        setCategories(data.categories || []);
        if (data.categories?.length > 0 && !activeCategory) {
          setActiveCategory(data.categories[0].id);
        }
      }
    } catch {}
    setIsLoading(false);
  };

  useEffect(() => {
    fetchMenu();
  }, []);

  const activeCategoryData = categories.find((c) => c.id === activeCategory);
  const items = activeCategoryData?.items || [];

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

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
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
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, isEdit: boolean) => {
    const file = e.target.files?.[0];
    if (file) {
      // Mock local URL for display, or simple storage
      const url = URL.createObjectURL(file);
      if (isEdit && editItem) {
        setEditItem({ ...editItem, image: url });
      } else {
        setImageUrl(url);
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
        fetchMenu();
      } else {
        showToast("❌ Failed to add item");
      }
    } catch {
      showToast("❌ Network error");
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
        }),
      });

      if (res.ok) {
        showToast("✅ Item updated!");
        setEditItem(null);
        fetchMenu();
      } else {
        showToast("❌ Failed to update item");
      }
    } catch {
      showToast("❌ Network error");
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
        setShowNewCatModal(false);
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
            <h1 className="text-display-sm font-bold text-on-background">Menu Manager</h1>
            <p className="text-body-md mt-xs text-on-surface-variant">Configure your restaurant categories and dishes.</p>
          </div>
          <div className="flex gap-sm">
            <button onClick={() => setShowNewCatModal(true)}
              className="px-md py-sm rounded-xl font-bold bg-surface-container-high border border-outline-variant text-sm transition-all hover:bg-surface-container active:scale-95 text-on-surface">
              + New Category
            </button>
            <button onClick={() => setShowNewItemModal(true)}
              className="px-lg py-sm rounded-xl font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-md flex items-center gap-xs"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span> Add Item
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
            <p className="text-sm text-on-surface-variant italic">No categories created yet. Click &quot;+ New Category&quot; to begin.</p>
          )}
        </div>

        {/* Items Grid */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-md">
          {items.map((item) => (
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
      {selectedItem && (
        <div className="w-[300px] bg-surface-container-lowest border-l border-outline-variant p-lg flex flex-col justify-between h-full animate-slide-in">
          <div className="space-y-lg">
            <div className="flex justify-between items-start">
              <h2 className="font-bold text-xl text-on-surface">Dish Details</h2>
              <button onClick={() => setSelectedItem(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container">
                <span className="material-symbols-outlined text-on-surface-variant">close</span>
              </button>
            </div>
            {selectedItem.image ? (
              <img src={selectedItem.image} alt={selectedItem.name} className="w-full h-40 rounded-2xl object-cover" />
            ) : (
              <div className="w-full h-40 rounded-2xl flex items-center justify-center" style={{ backgroundColor: "var(--color-surface-container)" }}>
                <span className="material-symbols-outlined text-4xl text-on-surface-variant opacity-30">restaurant</span>
              </div>
            )}
            <div>
              <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Name</p>
              <p className="font-bold text-lg mt-1 text-on-surface">{selectedItem.name}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Price</p>
              <p className="font-price-display font-bold text-xl mt-1 text-primary">{selectedItem.price.toLocaleString()} DZD</p>
            </div>
            <div>
              <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Description</p>
              <p className="text-sm mt-1 text-on-surface leading-relaxed">{selectedItem.description || "No description provided."}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-2">Track Stock</p>
              <div className="flex items-center gap-md">
                <button
                  onClick={() => handleUpdateStock(selectedItem, selectedItem.stock === null ? 10 : null)}
                  className="px-sm py-xs rounded-lg text-xs font-bold border transition-colors hover:bg-surface-container text-on-surface"
                  style={{ borderColor: "var(--color-outline-variant)" }}>
                  {selectedItem.stock === null ? "Enable Tracker" : "Disable Tracker"}
                </button>
                {selectedItem.stock !== null && (
                  <input type="number" value={selectedItem.stock}
                    onChange={(e) => handleUpdateStock(selectedItem, parseInt(e.target.value) || 0)}
                    className="w-16 p-xs text-center font-mono font-bold rounded-lg border border-outline-variant bg-surface-container-low" />
                )}
              </div>
            </div>
          </div>

          <div className="flex gap-sm pt-md border-t border-outline-variant">
            <button onClick={() => handleDeleteClick(selectedItem.id)}
              className="flex-1 py-sm rounded-xl font-bold border hover:bg-red-50 transition-colors"
              style={{ color: "var(--color-error)", borderColor: "var(--color-error)" }}>
              Delete
            </button>
            <button onClick={() => setEditItem(selectedItem)}
              className="flex-1 py-sm rounded-xl font-bold text-white transition-all hover:opacity-90"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
              Edit
            </button>
          </div>
        </div>
      )}

      {/* New Item Modal */}
      {showNewItemModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-md">
          <form onSubmit={handleAddItem} className="bg-background w-[448px] max-w-[90vw] rounded-3xl p-xl shadow-2xl relative">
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
              <div>
                <label className="block text-sm font-bold text-on-surface-variant mb-1">Image Upload URL</label>
                <input type="text" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="http://..."
                  className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
              </div>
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
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-md">
          <form onSubmit={handleSaveEdit} className="bg-background w-[448px] max-w-[90vw] rounded-3xl p-xl shadow-2xl relative">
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
              <div>
                <label className="block text-sm font-bold text-on-surface-variant mb-1">Image URL</label>
                <input type="text" value={editItem.image ?? ""} onChange={(e) => setEditItem({ ...editItem, image: e.target.value })}
                  className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary" />
              </div>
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

      {/* New Category Modal */}
      {showNewCatModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-md">
          <form onSubmit={handleAddCategory} className="bg-background w-[384px] max-w-[90vw] rounded-3xl p-xl shadow-2xl relative">
            <h2 className="font-display-md text-2xl font-bold mb-md">New Category</h2>
            <div className="mb-xl">
              <label className="block text-sm font-bold text-on-surface-variant mb-1">Category Name</label>
              <input required type="text" value={newCatName} onChange={(e) => setNewCatName(e.target.value)}
                className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary"
                placeholder="e.g. Hot Drinks" />
            </div>
            <div className="flex gap-sm">
              <button type="button" onClick={() => setShowNewCatModal(false)}
                className="flex-1 py-md rounded-2xl border border-outline-variant hover:bg-surface-container font-bold transition-colors">
                Cancel
              </button>
              <button type="submit"
                className="flex-1 py-md rounded-2xl font-bold text-white transition-all hover:opacity-90"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                Create
              </button>
            </div>
          </form>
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
              <h3 className="font-bold text-xl text-on-surface">Delete Menu Item</h3>
            </div>
            <p className="text-body-md text-on-surface-variant mb-xl leading-relaxed">
              Are you sure you want to delete this menu item? This action cannot be undone.
            </p>
            <div className="flex gap-md">
              <button type="button" onClick={() => setDeleteConfirmOpen(false)}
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
