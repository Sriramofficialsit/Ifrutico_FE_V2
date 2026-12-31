// "Order Now" enquiry form, mounted once in the site layout so every page can open it:
// window.dispatchEvent(new CustomEvent("open-order-modal", { detail: { productName } }))
import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ShoppingBag, Phone, MessageSquare, Send, Loader2 } from "lucide-react";

const OrderEnquiryModal = () => {
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [orderForm, setOrderForm] = useState({ mobile: "", message: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null);

  useEffect(() => {
    const open = (e) => {
      setSelectedProduct(e.detail?.productName || "General Enquiry");
      setSubmitStatus(null);
      setIsOrderModalOpen(true);
    };
    window.addEventListener("open-order-modal", open);
    return () => window.removeEventListener("open-order-modal", open);
  }, []);

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    if (!/^[0-9]{10}$/.test(orderForm.mobile)) {
      setSubmitStatus({ type: "error", msg: "Please enter a valid 10-digit mobile number." });
      return;
    }
    setIsSubmitting(true);
    setSubmitStatus(null);
    try {
      const response = await fetch(`/api/order-leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName: selectedProduct,
          mobile: orderForm.mobile,
          message: orderForm.message
        }),
      });
      const data = await response.json();
      if (data.success) {
        setSubmitStatus({ type: "success", msg: "Enquiry sent! We will contact you soon." });
        setTimeout(() => {
          setIsOrderModalOpen(false);
          setOrderForm({ mobile: "", message: "" });
          setSubmitStatus(null);
        }, 3000);
      } else {
        setSubmitStatus({ type: "error", msg: data.message });
      }
    } catch {
      setSubmitStatus({ type: "error", msg: "Something went wrong. Please try again." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {/* Order Enquiry Modal */}
      <AnimatePresence>
        {isOrderModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
              onClick={() => !isSubmitting && setIsOrderModalOpen(false)}
            />
            <motion.div
              className="relative bg-white rounded-[2.5rem] p-8 sm:p-10 w-full max-w-md shadow-2xl border border-gray-100 overflow-hidden"
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary-green to-secondary-green" />
              
              <button
                onClick={() => setIsOrderModalOpen(false)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-gray-100 transition-colors"
              >
                <X className="w-6 h-6 text-gray-400" />
              </button>

              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-primary-green/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <ShoppingBag className="w-8 h-8 text-primary-green" />
                </div>
                <h3 className="text-2xl font-outfit font-black text-gray-900 mb-2">
                  {selectedProduct === "General Enquiry" ? "Quick Enquiry" : `Order ${selectedProduct}`}
                </h3>
                <p className="text-gray-500 font-inter text-sm">Send an enquiry and we'll get back to you shortly.</p>
              </div>

              <form onSubmit={handleOrderSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <label className="font-inter text-xs font-black text-gray-400 uppercase tracking-widest ml-1">Mobile Number</label>
                  <div className="relative">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="tel"
                      required
                      placeholder="Enter 10-digit number"
                      className="w-full pl-12 pr-6 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary-green/20 focus:border-primary-green transition-all font-inter"
                      value={orderForm.mobile}
                      onChange={(e) => setOrderForm({ ...orderForm, mobile: e.target.value.replace(/[^0-9]/g, "").slice(0, 10) })}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-inter text-xs font-black text-gray-400 uppercase tracking-widest ml-1">Special Message (Optional)</label>
                  <div className="relative">
                    <MessageSquare className="absolute left-4 top-4 w-5 h-5 text-gray-400" />
                    <textarea
                      placeholder="Any specific requirement?"
                      className="w-full pl-12 pr-6 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary-green/20 focus:border-primary-green transition-all font-inter h-32 resize-none"
                      value={orderForm.message}
                      onChange={(e) => setOrderForm({ ...orderForm, message: e.target.value })}
                    />
                  </div>
                </div>

                {submitStatus && (
                  <motion.p
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`text-sm font-inter font-bold text-center ${submitStatus.type === "success" ? "text-primary-green" : "text-red-500"}`}
                  >
                    {submitStatus.msg}
                  </motion.p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-5 bg-primary-green text-white font-inter font-black rounded-2xl hover:bg-secondary-green transition-all duration-300 shadow-lg shadow-green-500/20 flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
                  {isSubmitting ? "Sending..." : "Submit Enquiry"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default OrderEnquiryModal;
