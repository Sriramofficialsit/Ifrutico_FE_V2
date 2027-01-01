import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { Leaf, ArrowUpRight, X, ShoppingBag } from "lucide-react";

import fruitsNew from "../images/categories/fruits.webp";
import vegetablesNew from "../images/categories/vegetables.webp";
import flowersNew from "../images/categories/flowers.webp";
import nutsNew from "../images/categories/nuts.webp";
import spicesNew from "../images/categories/spices.webp";
import herbalNew from "../images/categories/herbal.webp";
import { productImageMap } from "../flavourImages";

// Short line under each category name
const CATEGORY_META = {
  Fruits: { img: fruitsNew, tagline: "Sun-ripened fruit, churned fresh into creamy scoops" },
  Vegetables: { img: vegetablesNew, tagline: "Garden goodness you never knew could taste this sweet" },
  Flowers: { img: flowersNew, tagline: "Delicate, fragrant and naturally beautiful" },
  Nuts: { img: nutsNew, tagline: "Rich, roasted and full of crunch" },
  Spices: { img: spicesNew, tagline: "Warm, aromatic Indian classics" },
  Herbal: { img: herbalNew, tagline: "Cool, refreshing and good for you" },
};

const Categories = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);

  const Data = [
    { img: fruitsNew, category: "Fruits" },
    { img: vegetablesNew, category: "Vegetables" },
    { img: flowersNew, category: "Flowers" },
    { img: nutsNew, category: "Nuts" },
    { img: spicesNew, category: "Spices" },
    { img: herbalNew, category: "Herbal" },
  ];

  const menuData = {
    Fruits: [
      "Banana", "Papaya", "Sapota", "Muskmelon", "Amla", "Pineapple", "Grape", "Pear", "Kiwi", "Apple", "Cherry", "Strawberry", "Cocoa", "Pomegranate", "Avocado", "Jackfruit", "Beri", "Mango", "Guava", "Watermelon", "Custard Apple", "Coconut", "Lychee Love", "Peach", "Passion Fruit Paradise", "Dragon Fruit Delight Plum", "Datesplam", "Fig",
    ],
    Vegetables: [
      "Beetroot", "Carrot", "Green Chilly", "Sweet Potato", "Cucumber", "Pumpkin", "Mint", "Tomato", "Garlic", "Corn",
    ],
    Flowers: ["Hibiscus", "Jasmine", "Sunflower Butter", "Rose"],
    Nuts: [
      "Almond", "Ground Nuts", "Fig", "Walnut", "Black Walnut", "Cashew Nut", "Pistachio", "Sesame",
    ],
    Spices: ["Cinnamon", "Cardamon", "Fennel"],
    Herbal: ["Aloe Vera", "Basil"],
  };

  const openModal = (category) => {
    setSelectedCategory(category);
    setIsModalOpen(true);
  };
  
  const closeModal = () => setIsModalOpen(false);

  // The enquiry form lives in the site layout (OrderEnquiryModal), so it works on every page
  const openOrderModal = (productName, e) => {
    e?.stopPropagation();
    window.dispatchEvent(new CustomEvent("open-order-modal", { detail: { productName } }));
  };

  const totalFlavours = Object.values(menuData).reduce((n, l) => n + l.length, 0);
  const activeItems = menuData[selectedCategory] || [];
  const activeMeta = CATEGORY_META[selectedCategory] || {};

  return (
    <section id="categories" className="relative py-20 sm:py-28 bg-[#FBF8F1] overflow-hidden">

      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8 mb-10 sm:mb-14">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="max-w-2xl">
            <span className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.2em] uppercase text-primary-green">
              <Leaf className="w-4 h-4" /> Our natural bounty
            </span>
            <h2 className="mt-4 font-outfit text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-gray-900 leading-[1.05]">
              Explore our <span className="font-berkshire font-normal text-primary-green">Natural</span> Selection
            </h2>
            <p className="mt-4 text-gray-600 text-base sm:text-lg leading-relaxed">
              {totalFlavours}+ flavours made from real fruit, vegetables, flowers, nuts, spices and herbs. Pick a category to see every flavour.
            </p>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }}
            className="flex flex-col items-start lg:items-end gap-5 shrink-0">
            <div className="flex items-center gap-6 sm:gap-8">
              {[[totalFlavours, "Flavours"], [Data.length, "Categories"], ["0%", "Preservatives"]].map(([v, l]) => (
                <div key={l}>
                  <p className="font-outfit text-2xl font-extrabold text-gray-900 leading-none">{v}</p>
                  <p className="text-[11px] uppercase tracking-wider text-gray-500 mt-1">{l}</p>
                </div>
              ))}
            </div>
            <Link to="/pure-joy"
              className="group inline-flex items-center gap-3 h-12 pl-5 pr-2 rounded-full bg-gray-900 text-white text-sm font-semibold hover:bg-primary-green transition-colors">
              Experience Pure Joy 3D
              <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center group-hover:translate-x-0.5 transition-transform"><ArrowUpRight className="w-4 h-4" /></span>
            </Link>
          </motion.div>
        </div>

        {/* Bento grid: Fruits leads, the rest follow */}
        <div className="grid grid-cols-2 lg:grid-cols-4 auto-rows-[minmax(200px,auto)] sm:auto-rows-[minmax(240px,auto)] lg:auto-rows-[minmax(220px,auto)] gap-3 sm:gap-5">
          {Data.map((curr, index) => {
            const meta = CATEGORY_META[curr.category] || {};
            const items = menuData[curr.category] || [];
            const big = index === 0;
            return (
              <motion.button
                type="button"
                key={curr.category}
                onClick={() => openModal(curr.category)}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ delay: index * 0.06, duration: 0.5 }}
                className={`group relative overflow-hidden rounded-3xl text-left bg-gray-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-green/40 ${big ? "col-span-2 row-span-2" : index === 1 ? "col-span-2 lg:col-span-2" : ""}`}
                aria-label={`See ${curr.category} flavours`}
              >
                <img src={curr.img} alt={`${curr.category} ice creams`} loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute top-3 left-3 sm:top-4 sm:left-4">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/90 backdrop-blur text-[11px] font-bold text-gray-900">
                    {items.length} flavour{items.length === 1 ? "" : "s"}
                  </span>
                </div>
                <span className="absolute top-3 right-3 sm:top-4 sm:right-4 w-10 h-10 rounded-full bg-white text-gray-900 flex items-center justify-center opacity-0 -translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
                  <ArrowUpRight className="w-5 h-5" />
                </span>
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 text-white">
                  <h3 className={`font-outfit font-extrabold tracking-tight leading-none ${big ? "text-3xl sm:text-5xl" : "text-xl sm:text-2xl"}`}>{curr.category}</h3>
                  {meta.tagline && <p className={`mt-2 text-white/80 ${big ? "text-sm sm:text-base max-w-sm" : "text-xs sm:text-sm line-clamp-1"}`}>{meta.tagline}</p>}
                  {big && (
                    <div className="mt-4 hidden sm:flex flex-wrap gap-2">
                      {items.slice(0, 5).map((it) => (
                        <span key={it} className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-xs font-medium">{it}</span>
                      ))}
                      {items.length > 5 && <span className="px-3 py-1 rounded-full bg-white text-gray-900 text-xs font-bold">+{items.length - 5} more</span>}
                    </div>
                  )}
                </div>
              </motion.button>
            );
          })}

          {/* Closing tile: completes the grid and gives undecided visitors a next step */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ delay: Data.length * 0.06, duration: 0.5 }}
            className="col-span-2 relative overflow-hidden rounded-3xl bg-primary-green text-white p-5 sm:p-7 flex flex-col justify-between"
          >
            <div className="absolute -right-10 -bottom-16 w-56 h-56 rounded-full bg-secondary-green/30" aria-hidden="true" />
            <div className="absolute right-16 -top-12 w-32 h-32 rounded-full bg-white/10" aria-hidden="true" />
            <div className="relative">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">Can't decide?</p>
              <h3 className="mt-2 font-outfit text-xl sm:text-3xl font-extrabold tracking-tight leading-tight max-w-sm">
                Tell us what you love, we'll pick your perfect scoop.
              </h3>
            </div>
            <div className="relative flex flex-col sm:flex-row sm:flex-wrap gap-2 mt-5">
              <button
                type="button"
                onClick={(e) => openOrderModal("General Enquiry", e)}
                className="inline-flex items-center justify-center gap-2 h-11 px-3 sm:px-5 rounded-full bg-white text-primary-green whitespace-nowrap text-sm font-bold hover:bg-[#FBF8F1] transition"
              >
                <ShoppingBag className="w-4 h-4" /> Quick enquiry
              </button>
              <button
                type="button"
                onClick={() => openModal("Fruits")}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 h-11 px-3 sm:px-5 rounded-full border border-white/40 whitespace-nowrap text-white text-sm font-semibold hover:bg-white/10 transition"
              >
                Browse all flavours <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Flavour browser */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-6" role="dialog" aria-modal="true" aria-label={`${selectedCategory} flavours`}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-gray-950/60 backdrop-blur-sm" onClick={closeModal} />
            <motion.div
              className="relative bg-white w-full sm:max-w-5xl max-h-[92vh] sm:max-h-[88vh] rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl overflow-hidden flex flex-col"
              initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
            >
              {/* Banner */}
              <div className="relative h-36 sm:h-44 shrink-0">
                <img src={activeMeta.img} alt="" className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/40 to-black/10" />
                <div className="relative h-full flex flex-col justify-end p-5 sm:p-8 text-white">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">{activeItems.length} flavours</p>
                  <h3 className="font-outfit text-3xl sm:text-4xl font-extrabold tracking-tight">{selectedCategory}</h3>
                  {activeMeta.tagline && <p className="text-sm text-white/80 mt-1">{activeMeta.tagline}</p>}
                </div>
                <button onClick={closeModal} aria-label="Close"
                  className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 hover:bg-white flex items-center justify-center text-gray-800 transition">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Category tabs */}
              <div className="shrink-0 border-b border-gray-100 px-4 sm:px-8 py-3 flex gap-2 overflow-x-auto" data-lenis-prevent>
                {Data.map((c) => (
                  <button key={c.category} onClick={(e) => { setSelectedCategory(c.category); e.currentTarget.parentElement.nextElementSibling?.scrollTo({ top: 0 }); }}
                    className={`shrink-0 h-9 px-4 rounded-full text-sm font-semibold transition ${c.category === selectedCategory ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                    {c.category} <span className={c.category === selectedCategory ? "text-white/60" : "text-gray-400"}>{menuData[c.category].length}</span>
                  </button>
                ))}
              </div>

              {/* Flavours */}
              <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-8" data-lenis-prevent>
                <div key={selectedCategory} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                  {activeItems.map((item, index) => (
                    <motion.div key={item}
                      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * 0.025, 0.4) }}
                      className="group rounded-2xl border border-gray-100 bg-white overflow-hidden hover:shadow-lg hover:shadow-gray-900/5 hover:-translate-y-0.5 transition">
                      <div className="aspect-square overflow-hidden bg-[#F3EEE2]">
                        {productImageMap[item] ? (
                          <img src={productImageMap[item]} alt={`${item} ice cream - Frutico`} loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-primary-green"><Leaf className="w-10 h-10" /></div>
                        )}
                      </div>
                      <div className="p-3 sm:p-4 flex items-center justify-between gap-2">
                        <p className="font-outfit font-bold text-gray-900 text-sm sm:text-base leading-tight">{item}</p>
                        <button onClick={(e) => openOrderModal(item, e)} aria-label={`Order ${item}`}
                          className="shrink-0 w-9 h-9 rounded-full bg-primary-green/10 text-primary-green hover:bg-primary-green hover:text-white flex items-center justify-center transition">
                          <ShoppingBag className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </section>
  );
};

export default Categories;
