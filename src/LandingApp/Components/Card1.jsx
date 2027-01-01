import React from "react";
import { Star, ShoppingBag } from "lucide-react";

// Signature flavour card for "Our Classic Favorites". Structured data for these cards lives in Favorites.jsx.
const order = (name) =>
  window.dispatchEvent(new CustomEvent("open-order-modal", { detail: { productName: name } }));

const Card1 = ({ img, name, price, ratings, ratingCount, des, badge }) => (
  <article className="group h-full flex flex-col rounded-[1.5rem] sm:rounded-[1.75rem] bg-white ring-1 ring-gray-900/[0.06] shadow-[0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_-12px_rgba(16,24,40,0.14)] hover:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_28px_56px_-20px_rgba(21,128,61,0.35)] hover:-translate-y-1.5 transition-all duration-500 overflow-hidden">
    {/* Photo */}
    <div className="relative m-2 sm:m-2.5 aspect-[4/3] rounded-[1.15rem] sm:rounded-[1.35rem] overflow-hidden bg-gray-100">
      <img
        src={img}
        alt={`${name} ice cream`}
        loading="lazy"
        className="absolute inset-0 w-full h-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />
      {badge && (
        <span className="absolute top-3 left-3 rounded-full bg-white/95 backdrop-blur px-2.5 py-1 text-[10px] sm:text-[11px] font-inter font-bold uppercase tracking-wider text-primary-green shadow-sm">
          {badge}
        </span>
      )}
      <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-gray-950/70 backdrop-blur px-2.5 py-1 text-xs font-inter font-semibold text-white">
        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
        {ratings}
        {ratingCount && <span className="text-white/60 font-normal">({ratingCount})</span>}
      </span>
    </div>

    {/* Details */}
    <div className="flex flex-col flex-1 px-4 pb-4 pt-2 sm:px-5 sm:pb-5 sm:pt-3">
      <h3 className="font-outfit text-lg sm:text-xl font-extrabold text-gray-900 leading-snug group-hover:text-primary-green transition-colors">
        {name}
      </h3>
      <p className="mt-1.5 text-gray-500 font-inter text-[13px] sm:text-sm leading-relaxed line-clamp-2">{des}</p>

      <div className="mt-auto pt-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-inter font-semibold uppercase tracking-[0.16em] text-gray-400">Price</p>
          <p className="font-outfit text-2xl font-black text-gray-900 tabular-nums leading-none mt-1">
            <span className="text-primary-green text-lg font-bold mr-0.5">₹</span>{price}
          </p>
        </div>
        <button
          type="button"
          onClick={() => order(name)}
          aria-label={`Order ${name}`}
          className="inline-flex items-center gap-2 h-10 sm:h-11 px-4 sm:px-5 rounded-full bg-gray-900 text-white font-inter font-bold text-sm hover:bg-primary-green active:scale-95 transition-all shadow-md"
        >
          <ShoppingBag className="w-4 h-4" />
          Order
        </button>
      </div>
    </div>
  </article>
);

export default Card1;
