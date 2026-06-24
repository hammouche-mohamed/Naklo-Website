"use client";

import { useState, useRef } from "react";

const mockCategories = [
  { id: "cat-1", name: "Starters",  itemsCount: 4 },
  { id: "cat-2", name: "Mains",     itemsCount: 12 },
  { id: "cat-3", name: "Specials",  itemsCount: 3 },
  { id: "cat-4", name: "Desserts",  itemsCount: 5 },
  { id: "cat-5", name: "Drinks",    itemsCount: 8 },
];

const mockItems = [
  { id: "item-1", categoryId: "cat-2", name: "Couscous Royal",  price: 1500, available: true,  stock: 2, description: "Authentic Algerian couscous with vegetables and meat.", img: "https://lh3.googleusercontent.com/aida-public/AB6AXuCTVw3we7usKq4PVL3Ei5DzjiRosNaDeUFhyuMDRGoAlYhuDQUgucEyzucAOb3YSPMDs7nn_53XqGzdT0bvA1l8oT52pfCUKxgXAXKV_f96ab2Jb_8bJraFUkqU_eBk5cU_SOMK4QUtB1m6juxKrwRtSJwy_ZtZTzYdr2NjPi1AjV3GeuH3p6L6O0RwKhuXh-AoN747q4zG5V_BDpZLTzU_hQUedn2UotSZ4E_KeY1bwsHe-0KMWhzr6Q4SmZGhrWmR14pbu977RLWR" },
  { id: "item-2", categoryId: "cat-2", name: "Tajine Zitoune", price: 1200, available: true,  stock: null, description: "Traditional olive tagine with chicken.", img: "https://lh3.googleusercontent.com/aida-public/AB6AXuBkAed1rp8w9uXFQcCcVSQ3Uwn1jStn6vBTtoqEco0WxYx2mudIOKVCvS8G9B3Pkpp4xLmekgonW28-G7DPZgg7wgzBMQ8WhL03ZCElnAyXWgOa-G6XYeCl2eOcdsd8yvj_vspPjGFLaLUUH1T1JnPcLvJWHqr_g7FFXemuc6Tm_Q0Ny_BPfAdLuochGAHfcZnVC21dX6FcyMsA6bd0RU7XB5iCxhVVzBvKyC3lrvXA7S3Wc_SaXaPqksgZxDEFwLZLVXcAeVXID0Sq" },
  { id: "item-3", categoryId: "cat-2", name: "Merguez Platter",price: 800,  available: false, stock: 0, description: "Spicy sausage platter.", img: "https://lh3.googleusercontent.com/aida-public/AB6AXuDltSeLMMak6S64yBYtv2s_pucM8QKngOfYDG1UQm6dw1AEX-oZit_jGidVfExntJPPA8PQ85VVt1JeupqpHbpz6hlC3QEz-7mVhpytuoRQcqRGSCI3GYOMh1CDBxA65wECfcKjiGIzI-T5cdHvFQmhR2hYB_TIjog59dOY9nzj5hjV5M9pFszwA8MXc7L09b1ul0lCDVm00FaxD-JzN3r9uU0sxIUp8Rc4Iv5KCdI7wMnWfFVNuElLmRXhuX7xl92nkMu5B_FPkCHl" },
  { id: "item-4", categoryId: "cat-5", name: "Mint Tea", price: 300, available: true, stock: null, description: "Fresh mint tea served hot.", img: "" },
  { id: "item-5", categoryId: "cat-5", name: "Coca Cola", price: 200, available: true, stock: null, description: "Chilled soda.", img: "" },
];

type Item = typeof mockItems[0];

export default function MenuManagerPage() {
  const [activeCategory, setActiveCategory] = useState("cat-2");
  const [items, setItems] = useState(mockItems);
  const [categories, setCategories] = useState(mockCategories);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [showNewItemModal, setShowNewItemModal] = useState(false);
  const [showNewCatModal, setShowNewCatModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [newItem, setNewItem] = useState({ name: "", price: "", description: "", img: "" });
  const [newCatName, setNewCatName] = useState("");
  const [editItem, setEditItem] = useState<Item | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const toggleAvailability = (id: string) => {
    setItems((prev) => prev.map((item) =>
      item.id === id ? { ...item, available: !item.available, stock: !item.available ? null : 0 } : item
    ));
  };

  const updateStock = (id: string, newStock: number | null) => {
    setItems((prev) => prev.map((item) => item.id === id ? { ...item, stock: newStock } : item));
  };

  const deleteItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    setSelectedItem(null);
    showToast("Item removed from menu");
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, isEdit: boolean) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      if (isEdit && editItem) {
        setEditItem({ ...editItem, img: url });
      } else {
        setNewItem((prev) => ({ ...prev, img: url }));
      }
    }
  };

  const handleAddItem = () => {
    if (!newItem.name.trim() || !newItem.price) return;
    const item: Item = { 
      id: `item-${Date.now()}`, 
      categoryId: activeCategory,
      name: newItem.name, 
      price: parseInt(newItem.price), 
      available: true, 
      stock: null, 
      description: newItem.description,
      img: newItem.img 
    };
    setItems((p) => [...p, item]);
    showToast(`✅ "${newItem.name}" added to menu!`);
    setShowNewItemModal(false);
    setNewItem({ name: "", price: "", description: "", img: "" });
  };

  const handleSaveEdit = () => {
    if (!editItem) return;
    setItems((p) => p.map((i) => i.id === editItem.id ? editItem : i));
    showToast("✅ Item updated!");
    setEditItem(null);
  };

  const handleAddCategory = () => {
    if (!newCatName.trim()) return;
    setCategories((p) => [...p, { id: `cat-${Date.now()}`, name: newCatName, itemsCount: 0 }]);
    showToast(`✅ Category "${newCatName}" created!`);
    setShowNewCatModal(false);
    setNewCatName("");
  };

  const filteredItems = items.filter((item) => item.categoryId === activeCategory);

  return (
    <div className="h-full flex flex-col">
      <div className="flex justify-between items-center mb-xl">
        <div>
          <h1 className="text-display-sm font-bold" style={{ color: "var(--color-on-background)" }}>Menu Manager</h1>
          <p className="text-body-md mt-xs" style={{ color: "var(--color-on-surface-variant)" }}>Add, edit, and toggle availability of your menu items.</p>
        </div>
        <button onClick={() => { setShowNewItemModal(true); setNewItem({ name: "", price: "", description: "", img: "" }); }}
          className="px-lg py-sm rounded-xl font-bold text-white flex items-center gap-sm transition-all hover:opacity-90 active:scale-95 shadow-md"
          style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span>
          New Item
        </button>
      </div>

      <div className="flex flex-1 gap-xl min-h-0 overflow-hidden">
        {/* Categories Sidebar */}
        <div className="w-64 flex flex-col gap-sm overflow-y-auto pr-sm custom-scrollbar">
          <div className="flex justify-between items-center px-sm mb-xs">
            <span className="font-label-md uppercase tracking-wider" style={{ color: "var(--color-on-surface-variant)" }}>Categories</span>
            <button onClick={() => setShowNewCatModal(true)}
              className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-surface-container-high"
              style={{ color: "var(--color-primary)" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span>
            </button>
          </div>
          {categories.map((cat) => {
            const count = items.filter(i => i.categoryId === cat.id).length;
            return (
              <button key={cat.id} onClick={() => setActiveCategory(cat.id)}
                className="w-full flex items-center justify-between px-md py-sm rounded-xl text-left transition-all"
                style={{
                  backgroundColor: activeCategory === cat.id ? "rgba(158,61,0,0.08)" : "transparent",
                  color: activeCategory === cat.id ? "var(--color-primary)" : "var(--color-on-surface)",
                  fontWeight: activeCategory === cat.id ? 700 : 500,
                }}>
                <div className="flex items-center gap-sm">
                  <span className="material-symbols-outlined" style={{ fontSize: "16px", color: "var(--color-on-surface-variant)", opacity: 0.5 }}>drag_indicator</span>
                  {cat.name}
                </div>
                <span className="text-label-md" style={{ color: activeCategory === cat.id ? "var(--color-primary)" : "var(--color-on-surface-variant)", opacity: 0.8 }}>{count > 0 ? count : cat.itemsCount}</span>
              </button>
            );
          })}
        </div>

        {/* Items Grid */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-sm">
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-md">
            {filteredItems.map((item) => (
              <div key={item.id} className="rounded-2xl p-md flex flex-col transition-all group"
                style={{ backgroundColor: "var(--color-surface-container-lowest)", border: "1px solid var(--color-outline-variant)", boxShadow: "0 2px 8px rgba(0,0,0,0.02)", opacity: item.available ? 1 : 0.6 }}>
                <div className="flex justify-between items-start mb-sm">
                  <span className="material-symbols-outlined cursor-grab" style={{ color: "var(--color-on-surface-variant)", opacity: 0.5 }}>drag_indicator</span>
                  <button onClick={() => setSelectedItem(item)}
                    className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-surface-container-high"
                    style={{ color: "var(--color-on-surface-variant)" }}>
                    <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>more_vert</span>
                  </button>
                </div>
                <div className="flex items-center gap-md mb-md">
                  {item.img ? (
                    <img src={item.img} alt={item.name} className="w-16 h-16 rounded-xl object-cover" />
                  ) : (
                    <div className="w-16 h-16 rounded-xl flex items-center justify-center" style={{ backgroundColor: "var(--color-surface-container)" }}>
                      <span className="material-symbols-outlined" style={{ fontSize: "28px", color: "var(--color-on-surface-variant)", opacity: 0.4 }}>restaurant_menu</span>
                    </div>
                  )}
                  <div>
                    <h3 className="font-headline-md text-base line-clamp-1">{item.name}</h3>
                    <p className="font-price-display mt-xs font-bold" style={{ color: "var(--color-primary)", fontSize: "14px" }}>{item.price.toLocaleString()} DZD</p>
                  </div>
                </div>
                {item.description && (
                  <p className="text-xs mb-md line-clamp-2" style={{ color: "var(--color-on-surface-variant)" }}>
                    {item.description}
                  </p>
                )}
                <div className="mt-auto flex items-center justify-between pt-sm" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                  <div className="flex items-center gap-sm">
                    <span className="text-label-md font-bold uppercase tracking-wider" style={{ color: item.available ? "var(--color-primary)" : "var(--color-on-surface-variant)", fontSize: "10px" }}>
                      {item.available ? "Available" : "Sold Out"}
                    </span>
                    {item.available && (
                      <div className="flex items-center gap-1 bg-surface-container-low px-2 py-1 rounded-md border border-outline-variant">
                        <span className="text-[10px] text-on-surface-variant font-bold uppercase">Stock</span>
                        <input type="number" min="0" value={item.stock === null ? "" : item.stock}
                          onChange={(e) => updateStock(item.id, e.target.value ? parseInt(e.target.value) : null)}
                          placeholder="∞" className="w-8 text-xs font-bold font-price-display bg-transparent text-center focus:outline-none" />
                      </div>
                    )}
                  </div>
                  <button onClick={() => toggleAvailability(item.id)}
                    className="w-12 h-6 rounded-full relative transition-colors flex-shrink-0"
                    style={{ backgroundColor: item.available ? "var(--color-primary)" : "var(--color-surface-container-high)" }}>
                    <div className="absolute top-1 w-4 h-4 rounded-full bg-white transition-all shadow-sm"
                      style={{ left: item.available ? "calc(100% - 20px)" : "4px" }} />
                  </button>
                </div>
              </div>
            ))}
            <button onClick={() => { setShowNewItemModal(true); setNewItem({ name: "", price: "", description: "", img: "" }); }}
              className="rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-sm transition-all hover:bg-surface-container-lowest"
              style={{ borderColor: "var(--color-outline-variant)", minHeight: "180px", color: "var(--color-on-surface-variant)" }}>
              <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ backgroundColor: "var(--color-surface-container)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "24px" }}>add</span>
              </div>
              <span className="font-label-md font-bold">Add to {categories.find((c) => c.id === activeCategory)?.name}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Item Options Modal ── */}
      {selectedItem && !editItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-[350px] max-w-full rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md">{selectedItem.name}</h2>
              <button onClick={() => setSelectedItem(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            <div className="space-y-sm">
              <button onClick={() => { setEditItem({ ...selectedItem }); setSelectedItem(null); }}
                className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-surface-container transition-colors text-left">
                <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "var(--color-primary)" }}>edit</span>
                <span className="font-bold">Edit Item</span>
              </button>
              <button onClick={() => { toggleAvailability(selectedItem.id); setSelectedItem(null); showToast(`Availability toggled`); }}
                className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-surface-container transition-colors text-left">
                <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "#d97706" }}>toggle_on</span>
                <span className="font-bold">{selectedItem.available ? "Mark as Sold Out" : "Mark as Available"}</span>
              </button>
              <button onClick={() => deleteItem(selectedItem.id)}
                className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-red-50 transition-colors text-left">
                <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "var(--color-error)" }}>delete</span>
                <span className="font-bold" style={{ color: "var(--color-error)" }}>Remove from Menu</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Item Modal ── */}
      {editItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-[450px] max-w-full rounded-3xl p-xl shadow-2xl animate-fade-up flex flex-col" style={{ backgroundColor: "var(--color-surface-container-lowest)", maxHeight: "90vh" }}>
            <div className="flex justify-between items-center mb-lg flex-shrink-0">
              <h2 className="text-headline-md">Edit Item</h2>
              <button onClick={() => setEditItem(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            
            <div className="space-y-md overflow-y-auto custom-scrollbar pr-sm pb-sm flex-1">
              {/* Image Upload */}
              <div className="flex flex-col items-center justify-center mb-md">
                <input type="file" accept="image/*" className="hidden" ref={editFileInputRef} onChange={(e) => handleImageUpload(e, true)} />
                <div onClick={() => editFileInputRef.current?.click()} className="w-24 h-24 rounded-2xl border-2 border-dashed border-outline-variant flex items-center justify-center overflow-hidden cursor-pointer hover:border-primary transition-colors relative group">
                  {editItem.img ? (
                    <>
                      <img src={editItem.img} alt="Preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/50 hidden group-hover:flex items-center justify-center">
                        <span className="material-symbols-outlined text-white">edit</span>
                      </div>
                    </>
                  ) : (
                    <span className="material-symbols-outlined text-on-surface-variant opacity-50 group-hover:text-primary transition-colors">add_photo_alternate</span>
                  )}
                </div>
                <span className="text-xs text-on-surface-variant mt-2">Click to change picture</span>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Item Name</label>
                <input type="text" value={editItem.name}
                  onChange={(e) => setEditItem({ ...editItem, name: e.target.value })}
                  className="w-full rounded-xl text-sm focus:outline-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
              </div>
              
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Price (DZD)</label>
                <input type="number" value={String(editItem.price)}
                  onChange={(e) => setEditItem({ ...editItem, price: parseInt(e.target.value) || 0 })}
                  className="w-full rounded-xl text-sm focus:outline-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Description</label>
                <textarea rows={3} value={editItem.description}
                  onChange={(e) => setEditItem({ ...editItem, description: e.target.value })}
                  className="w-full rounded-xl text-sm focus:outline-none resize-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
              </div>
              
              <button onClick={handleSaveEdit}
                className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── New Item Modal ── */}
      {showNewItemModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-[450px] max-w-full rounded-3xl p-xl shadow-2xl animate-fade-up flex flex-col" style={{ backgroundColor: "var(--color-surface-container-lowest)", maxHeight: "90vh" }}>
            <div className="flex justify-between items-center mb-lg flex-shrink-0">
              <h2 className="text-headline-md">New Menu Item</h2>
              <button onClick={() => setShowNewItemModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            
            <div className="space-y-md overflow-y-auto custom-scrollbar pr-sm pb-sm flex-1">
              {/* Image Upload */}
              <div className="flex flex-col items-center justify-center mb-md">
                <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={(e) => handleImageUpload(e, false)} />
                <div onClick={() => fileInputRef.current?.click()} className="w-24 h-24 rounded-2xl border-2 border-dashed border-outline-variant flex items-center justify-center overflow-hidden cursor-pointer hover:border-primary transition-colors relative group">
                  {newItem.img ? (
                    <>
                      <img src={newItem.img} alt="Preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/50 hidden group-hover:flex items-center justify-center">
                        <span className="material-symbols-outlined text-white">edit</span>
                      </div>
                    </>
                  ) : (
                    <span className="material-symbols-outlined text-on-surface-variant opacity-50 group-hover:text-primary transition-colors">add_photo_alternate</span>
                  )}
                </div>
                <span className="text-xs text-on-surface-variant mt-2">Upload picture</span>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Item Name</label>
                <input type="text" placeholder="e.g. Couscous Royal" value={newItem.name}
                  onChange={(e) => setNewItem((p) => ({ ...p, name: e.target.value }))}
                  className="w-full rounded-xl text-sm focus:outline-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
              </div>
              
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Price (DZD)</label>
                <input type="number" placeholder="e.g. 1500" value={newItem.price}
                  onChange={(e) => setNewItem((p) => ({ ...p, price: e.target.value }))}
                  className="w-full rounded-xl text-sm focus:outline-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Description</label>
                <textarea rows={3} placeholder="Add a description for this item..." value={newItem.description}
                  onChange={(e) => setNewItem((p) => ({ ...p, description: e.target.value }))}
                  className="w-full rounded-xl text-sm focus:outline-none resize-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
              </div>

              <button onClick={handleAddItem}
                className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                Add to Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── New Category Modal ── */}
      {showNewCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-[350px] max-w-full rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md">New Category</h2>
              <button onClick={() => setShowNewCatModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            <div className="space-y-md">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Category Name</label>
                <input type="text" placeholder="e.g. Salads" value={newCatName} onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full rounded-xl text-sm focus:outline-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
              </div>
              <button onClick={handleAddCategory}
                className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                Create Category
              </button>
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
    </div>
  );
}
