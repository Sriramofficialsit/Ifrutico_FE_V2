import { useState, useEffect } from 'react';
import { DEFAULT_BILLING_CONFIG, pricePer, linksOf, convert, canConvert } from '../utils/billModes';
import { unitOf, isLowStock, formatQty, priceQtyOf, perLabel, toPacks, fromPacks, formatStock, stockUnitLabel, wholePacks } from '../utils/units';
// Box count for the forms/export: whole boxes for packed products, the plain quantity for loose ones
const boxCount = (qty, item) => (priceQtyOf(item) !== 1 ? wholePacks(qty, item) : toPacks(qty, item));
import { Plus, PackagePlus, Edit, AlertCircle, X, Trash2, ArrowRightLeft, Layers, Check, Image as ImageIcon, FileSpreadsheet, Loader2, Search, Boxes, PackageCheck, PackageX, AlertTriangle, ChevronLeft, ChevronRight, Building2, Tag } from 'lucide-react';
import { useAuth } from '../Context/AuthContext';
import { apiFetch, assetUrl } from '../utils/api';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { exportXlsx, stamp } from '../utils/xlsx';

const PRESET_CATEGORIES = ["fruits", "vegetables", "flowers", "nuts", "spices", "herbals"];
const CUSTOM = "__custom__"; // category <select> value that reveals the free-text input

// One box / pack of a product in all three measures. Price and stock are per box; the box ratios
// (weight : volume : pcs/scoops) drive every conversion in Retail, Events (litres) and Stalls (scoops / pcs).
const BOX_DIMS = [
  { key: 'weight', label: 'Weight', qty: 'wQty', tot: 'wTot', unit: 'wUnit', units: [['kg', 'kg'], ['g', 'g']], chips: { kg: [1, 2, 4, 5], g: [250, 500, 1000] } },
  { key: 'volume', label: 'Volume', qty: 'vQty', tot: 'vTot', unit: 'vUnit', units: [['ltr', 'ltr'], ['ml', 'ml']], chips: { ltr: [1, 2, 4, 5], ml: [250, 500, 1000] } },
  { key: 'count', label: 'Pieces / Scoops', qty: 'cQty', tot: 'cTot', unit: 'cUnit', units: [['pcs', 'pcs'], ['scoop', 'scoops']], chips: { pcs: [1, 6, 12, 24], scoop: [20, 40, 50, 60] } },
];
// qtyBasis: box contents entered per box, or as the total for all boxes (per box = total / no. of boxes).
// Weight is always entered as the overall weight of all boxes.
const QTY_ENTRY = { qtyBasis: 'box', wTot: '', vTot: '', cTot: '' };
const isTotalDim = (f, d) => d.key === 'weight' || f.qtyBasis === 'total';
const EMPTY_BOX = { wQty: '', wUnit: 'kg', vQty: '', vUnit: 'ltr', cQty: '', cUnit: 'pcs', track: 'weight', ...QTY_ENTRY };
const r3n = (n) => Math.round(n * 1000) / 1000;
const r6n = (n) => Math.round(n * 1e6) / 1e6;
// In 'total' mode, recompute the per-box amounts from the totals and the box count (stock)
const syncTotals = (f) => {
  const n = Number(f.stock);
  const next = { ...f };
  BOX_DIMS.forEach((d) => {
    if (!isTotalDim(f, d)) return;
    const t = Number(f[d.tot]);
    // No box count yet (e.g. editing an out-of-stock product): keep the saved per-box amount until a total is typed
    if (!(n > 0) && f[d.tot] === '') return;
    next[d.qty] = t > 0 && n > 0 ? String(r6n(t / n)) : '';
  });
  return next;
};
// Editing: changing the box count adds / removes whole boxes, so the per-box contents stay and the totals follow
// (a new product works the other way round: per box = total ÷ boxes)
const totalsFromBox = (f) => {
  const n = Number(f.stock);
  const next = { ...f };
  BOX_DIMS.forEach((d) => {
    if (!isTotalDim(f, d)) return;
    const q = Number(f[d.qty]);
    next[d.tot] = q > 0 && n > 0 ? String(r6n(q * n)) : ''; // '' keeps the per-box amount (see syncTotals)
  });
  return next;
};
// Fields that define the stock: if none changed in the Edit form, saving must not touch stock at all
// (a bill made while the form was open would otherwise be undone)
const STOCK_FIELDS = ['stock', 'track', 'qtyBasis', ...BOX_DIMS.flatMap((d) => [d.qty, d.tot, d.unit])];
// Form fields -> what is saved: stock unit + amount per box (priceQty) + box contents in g / ml / count
const boxOf = (f) => {
  const dims = BOX_DIMS.filter((d) => Number(f[d.qty]) > 0);
  const track = dims.find((d) => d.key === f.track) || dims[0];
  return {
    dims,
    track: track?.key,
    unit: track ? f[track.unit] : 'pcs',
    priceQty: track ? Number(f[track.qty]) : 1,
    packWeight: Number(f.wQty) > 0 ? r3n(Number(f.wQty) * (f.wUnit === 'kg' ? 1000 : 1)) : 0,
    packVolume: Number(f.vQty) > 0 ? r3n(Number(f.vQty) * (f.vUnit === 'ltr' ? 1000 : 1)) : 0,
    packCount: Number(f.cQty) > 0 ? Number(f.cQty) : 0,
    packCountUnit: f.cUnit,
  };
};
// Price is saved per box; the form can take it per box or per kg (converted with the box weight)
const r2n = (n) => Math.round(n * 100) / 100;
const boxPriceOf = (f) => {
  if (f.priceBasis !== 'kg') return f.price;
  const kg = boxOf(f).packWeight / 1000;
  const p = Number(f.kgPrice);
  return kg > 0 && p > 0 ? String(r2n(p * kg)) : '';
};
// Saved product -> form fields (older products without box contents are filled from their unit / piece weight / density)
const boxFromItem = (item) => {
  const u = unitOf(item);
  const q = priceQtyOf(item);
  const W = Number(item.packWeight) || (u === 'kg' ? q * 1000 : u === 'g' ? q : u === 'pcs' && Number(item.pieceGrams) > 0 ? q * Number(item.pieceGrams) : 0);
  const V = Number(item.packVolume) || (u === 'ltr' ? q * 1000 : u === 'ml' ? q : W && Number(item.gramsPerLitre) > 0 ? (W / Number(item.gramsPerLitre)) * 1000 : 0);
  const N = Number(item.packCount) || (u === 'pcs' || u === 'scoop' ? q : 0);
  const wUnit = u === 'g' || (W > 0 && W < 1000 && u !== 'kg') ? 'g' : 'kg';
  const vUnit = u === 'ml' || (V > 0 && V < 1000 && u !== 'ltr') ? 'ml' : 'ltr';
  return {
    wQty: W ? String(r3n(wUnit === 'kg' ? W / 1000 : W)) : '', wUnit,
    vQty: V ? String(r3n(vUnit === 'ltr' ? V / 1000 : V)) : '', vUnit,
    cQty: N ? String(N) : '', cUnit: item.packCountUnit || (u === 'scoop' ? 'scoop' : 'pcs'),
    track: u === 'kg' || u === 'g' ? 'weight' : u === 'ltr' || u === 'ml' ? 'volume' : 'count',
  };
};

// ---- Stock page building blocks (module level so they keep identity between renders) ----
const StockBadge = ({ item, qty = item.stock }) => {
  const out = !(qty > 0);
  const low = !out && isLowStock({ ...item, stock: qty });
  const tone = out ? 'bg-red-50 text-red-700 border-red-200' : low ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200';
  const dot = out ? 'bg-red-500' : low ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${tone}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {out ? 'Out of stock' : formatStock(qty, item)}
    </span>
  );
};

const Thumb = ({ item, size = 'w-11 h-11' }) => (
  <div className={`${size} rounded-xl overflow-hidden bg-gray-100 border border-gray-200 flex items-center justify-center flex-shrink-0`}>
    {item.images?.[0]
      ? <img src={assetUrl(item.images[0])} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
      : <ImageIcon size={18} className="text-gray-400" />}
  </div>
);

const ActionBtn = ({ title, onClick, tone = 'emerald', children }) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    onClick={onClick}
    className={`w-9 h-9 inline-flex items-center justify-center border border-gray-200 bg-white transition-colors ${
      tone === 'red' ? 'text-red-500 hover:bg-red-50 hover:border-red-200' : 'text-emerald-600 hover:bg-emerald-50 hover:border-emerald-200'
    }`}
  >
    {children}
  </button>
);


export default function Stock() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [items, setItems] = useState([]);
  // Admin: 'central' or a branch id. Staff are always pinned to their own branch by the API.
  const [branches, setBranches] = useState([]);
  const [branchFilter, setBranchFilter] = useState('central');
  const [transferItem, setTransferItem] = useState(null);
  const [transfer, setTransfer] = useState({ branchId: '', quantity: '', direction: 'to_branch' });

  // Bulk transfer: selection persists across pages (keyed by SKU)
  const [selected, setSelected] = useState({});
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulk, setBulk] = useState({ branchId: '', direction: 'to_branch', qty: {} });
  const selectedItems = Object.values(selected);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentItem, setCurrentItem] = useState(null);
  const [loadedForm, setLoadedForm] = useState(null); // Edit: form as opened, to tell whether stock was changed
  
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState(null);
  const LIMIT = 10;
  
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [formData, setFormData] = useState({
    itemName: '',
    sku: '',
    category: 'fruits',
    customCategory: '',
    price: '', // per box (what is saved)
    priceBasis: 'box', // 'box' | 'kg' — how the price is entered in the form
    kgPrice: '',
    gstIncluded: false, // false = price is before GST (5% added at billing)
    stock: '', // in boxes
    ...EMPTY_BOX, // box contents: weight / volume / pcs-or-scoops, and which one stock is tracked in
  });
  const [billingCfg, setBillingCfg] = useState(DEFAULT_BILLING_CONFIG);
  const [imageFiles, setImageFiles] = useState([]);
  const [categories, setCategories] = useState(PRESET_CATEGORIES);

  const fetchItems = (p = 1) => {
    setLoading(true);
    let url = `/product/fetch?page=${p}&limit=${LIMIT}`;
    if (search.trim()) url += `&search=${encodeURIComponent(search.trim())}`;
    if (categoryFilter) url += `&category=${encodeURIComponent(categoryFilter)}`;
    if (isAdmin && branchFilter !== 'central') url += `&branch=${branchFilter}`;
    
    apiFetch(url)
      .then((data) => {
        setItems(data.data || []);
        setTotalPages(data.totalPages || 1);
        setPage(data.page || 1);
        setTotal(data.total || 0);
        if (data.summary) setSummary(data.summary);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    // Debounce search slightly
    const timer = setTimeout(() => {
      fetchItems(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search, branchFilter, categoryFilter]);

  // Categories for the filter (presets + every custom one in use)
  useEffect(() => {
    apiFetch('/product/categories').then((res) => { if (Array.isArray(res.data)) setCategories(res.data); }).catch(() => {});
  }, []);

  // Scoop size and grams per litre, for the auto-calculated prices in the product form
  useEffect(() => {
    apiFetch('/billing-config').then((d) => d.data && setBillingCfg({ ...DEFAULT_BILLING_CONFIG, ...d.data })).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    apiFetch('/sales/all?page=1&limit=100')
      .then((d) => setBranches((d.data || []).filter((u) => u.role === 'staff')))
      .catch(console.error);
  }, [isAdmin]);

  // Add newly received boxes to central stock (atomic on the server, so sales in between are kept)
  const [restockItem, setRestockItem] = useState(null);
  const [restockQty, setRestockQty] = useState('');       // number of boxes received
  const [restockWeight, setRestockWeight] = useState(''); // total weight received
  const [restockWUnit, setRestockWUnit] = useState('kg');
  const openRestock = (item) => { setRestockItem(item); setRestockQty(''); setRestockWeight(''); };
  // Packed products (sold per box) are restocked by a whole number of boxes. When the total weight received is
  // given, stock grows by exactly that weight and the box size becomes the average box (10 × 1.95 kg + 10 × 1.85 kg
  // = 20 × 1.9 kg = 38 kg); without it each box adds one box of today's size.
  // Loose products (price per 1 unit) are added by quantity, or by weight when that converts.
  const byWeightOk = (item) => !!item && canConvert('kg', unitOf(item), item, billingCfg);
  const isPacked = (item) => !!item && priceQtyOf(item) !== 1;
  const restockUnits = () => {
    if (!restockItem) return 0;
    if (isPacked(restockItem) || !byWeightOk(restockItem)) return Number(restockQty) > 0 ? fromPacks(restockQty, restockItem) : 0;
    const w = Number(restockWeight);
    const q = w > 0 ? convert(w, restockWUnit, unitOf(restockItem), restockItem, billingCfg) : null;
    if (q === null) return 0;
    return unitOf(restockItem) === 'pcs' ? Math.round(q) : Math.round(q * 1000) / 1000;
  };
  // "Central after: 20 × 1.9 kg (38 kg)" — what the server will compute when a total weight is given for a packed product
  const restockPreview = (item) => {
    const boxes = Number(restockQty);
    const w = Number(restockWeight);
    if (!(Number.isInteger(boxes) && boxes > 0 && w > 0)) return null;
    const unit = unitOf(item);
    if (unit !== 'kg' && unit !== 'g') return null; // only weight-stocked boxes are averaged on the server
    const added = convert(w, restockWUnit, unit, item, billingCfg);
    if (!(added > 0)) return null;
    const before = Number(item.centralStock ?? item.stock) || 0;
    const total = before + added;
    const per = Math.max(0.001, Math.round((total / (before / priceQtyOf(item) + boxes)) * 1000) / 1000);
    return `${formatQty(Math.round(w / boxes * 1000) / 1000, restockWUnit)} per box. Central after: ${formatStock(total, { ...item, priceQty: per })}.`;
  };
  const handleRestock = async (e) => {
    e.preventDefault();
    const packed = isPacked(restockItem);
    const boxes = Number(restockQty);
    if (packed && !(Number.isInteger(boxes) && boxes > 0)) {
      toast.error('Number of boxes must be a whole number');
      return;
    }
    const qty = restockUnits();
    if (!(qty > 0)) {
      toast.error(byWeightOk(restockItem) && !packed ? 'Enter the total weight received' : 'Enter how many boxes to add');
      return;
    }
    const w = Number(restockWeight);
    const added = packed
      ? `${boxes} box${boxes === 1 ? '' : 'es'}${w > 0 ? ` (${formatQty(w, restockWUnit)})` : ''}`
      : byWeightOk(restockItem) ? formatQty(w, restockWUnit) : formatStock(qty, restockItem);
    setSubmitting(true);
    try {
      // Packed by weight: send the average weight of one box received; the server adds the exact weight and averages the box size
      const perBoxG = packed && w > 0 ? Math.round(convert(w, restockWUnit, 'g', restockItem, billingCfg) / boxes * 1000) / 1000 : 0;
      const body = packed ? { sku: restockItem.sku, boxes, ...(perBoxG > 0 ? { boxWeight: perBoxG } : {}) } : { sku: restockItem.sku, quantity: qty };
      await apiFetch('/product/restock', { method: 'POST', body });
      toast.success(`Added ${added} to ${restockItem.itemName}`);
      setRestockItem(null);
      fetchItems(page);
    } catch (err) {
      toast.error(err.message || 'Failed to add stock');
    } finally {
      setSubmitting(false);
    }
  };

  const openTransfer = (item) => {
    setTransferItem(item);
    setTransfer({ branchId: branches[0]?._id || '', quantity: '', direction: 'to_branch' });
  };

  // Transfers are typed as the total weight / amount (e.g. 3.5 kg), not a pack count. Typing everything
  // that's available sends the exact amount, so 3-decimal rounding can't leave a remainder behind
  const r3 = (n) => Math.round(Number(n || 0) * 1000) / 1000;
  const transferAvailable = () => !transferItem ? 0 : (transfer.direction === 'to_branch'
    ? Number(transferItem.centralStock ?? transferItem.stock ?? 0)
    : Number(transferItem.branchStocks?.find((b) => b.branchId === transfer.branchId)?.stock || 0));
  const transferQty = () => {
    const available = transferAvailable();
    return Number(transfer.quantity) === r3(available) ? available : r3(transfer.quantity);
  };
  const handleTransfer = async (e) => {
    e.preventDefault();
    if (!transfer.branchId || !(Number(transfer.quantity) > 0)) {
      toast.error('Choose a branch and enter a quantity greater than 0');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/product/transfer', {
        method: 'POST',
        body: { sku: transferItem.sku, branchId: transfer.branchId, quantity: transferQty(), direction: transfer.direction },
      });
      toast.success('Stock transferred');
      setTransferItem(null);
      fetchItems(page);
    } catch (err) {
      toast.error(err.message || 'Transfer failed');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleSelect = (item) =>
    setSelected((prev) => {
      const next = { ...prev };
      if (next[item.sku]) delete next[item.sku]; else next[item.sku] = item;
      return next;
    });
  const pageAllSelected = items.length > 0 && items.every((i) => selected[i.sku]);
  const togglePage = () =>
    setSelected((prev) => {
      const next = { ...prev };
      items.forEach((i) => { if (pageAllSelected) delete next[i.sku]; else next[i.sku] = i; });
      return next;
    });

  // What can actually move for a line, given the direction and chosen branch
  const availableFor = (item, branchId, direction) =>
    direction === 'to_branch'
      ? (item.centralStock ?? item.stock)
      : (item.branchStocks?.find((b) => b.branchId === branchId)?.stock || 0);

  const openBulk = () => {
    setBulk({ branchId: branches[0]?._id || '', direction: 'to_branch', qty: {} });
    setBulkOpen(true);
  };

  const fillMax = () =>
    setBulk((b) => ({
      ...b,
      qty: Object.fromEntries(selectedItems.map((i) => [i.sku, String(r3(availableFor(i, b.branchId, b.direction)))])),
    }));

  // Quantities are typed as total weight / amount; "max" maps back to the exact available amount so rounding can't overshoot it
  const bulkLines = selectedItems.map((i) => {
    const available = availableFor(i, bulk.branchId, bulk.direction);
    const typed = Number(bulk.qty[i.sku]) || 0;
    return { item: i, quantity: typed === r3(available) ? available : r3(typed), available };
  });
  const bulkReady = bulk.branchId && bulkLines.some((l) => l.quantity > 0) && bulkLines.every((l) => l.quantity <= l.available);

  const handleBulkTransfer = async (e) => {
    e.preventDefault();
    const lines = bulkLines.filter((l) => l.quantity > 0);
    if (!bulk.branchId || lines.length === 0) { toast.error('Choose a branch and enter at least one quantity'); return; }
    const over = lines.find((l) => l.quantity > l.available);
    if (over) { toast.error(`${over.item.itemName}: only ${formatStock(over.available, over.item)} available`); return; }
    setSubmitting(true);
    try {
      const res = await apiFetch('/product/transfer-bulk', {
        method: 'POST',
        body: { branchId: bulk.branchId, direction: bulk.direction, items: lines.map((l) => ({ sku: l.item.sku, quantity: l.quantity })) },
      });
      toast.success(res.message || 'Stock transferred');
      setBulkOpen(false);
      setSelected({});
      fetchItems(page);
    } catch (err) {
      toast.error(err.message || 'Bulk transfer failed');
    } finally {
      setSubmitting(false);
    }
  };

  const viewingBranch = isAdmin && branchFilter !== 'central';
  const branchName = branches.find((b) => b._id === branchFilter)?.name;

  // Export every product matching the current search / branch view (fetched in pages of 1000)
  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const rows = [];
      for (let p = 1, pages = 1; p <= pages && p <= 100; p++) {
        let url = `/product/fetch?page=${p}&limit=1000`;
        if (search.trim()) url += `&search=${encodeURIComponent(search.trim())}`;
    if (categoryFilter) url += `&category=${encodeURIComponent(categoryFilter)}`;
        if (isAdmin && branchFilter !== 'central') url += `&branch=${branchFilter}`;
        const data = await apiFetch(url);
        rows.push(...(data.data || []));
        pages = data.totalPages || 1;
      }
      if (!rows.length) { toast.error('No items to export'); return; }
      const stockLabel = viewingBranch ? `${branchName || 'Branch'} Stock` : isAdmin ? 'Central Stock' : 'Stock';
      const columns = [
        { header: 'SKU', key: 'sku', width: 16 },
        { header: 'Item Name', key: 'itemName', width: 28 },
        { header: 'Category', key: 'category', width: 16 },
        { header: 'Price', value: (i) => Number(i.price) || 0, numFmt: '#,##0.00' },
        { header: 'Price Per', value: (i) => perLabel(i).replace(/^\//, '') || unitOf(i), width: 14 },
        { header: 'GST', value: (i) => (i.gstIncluded ? 'Incl. GST' : '+5% GST') },
        { header: `${stockLabel} (boxes)`, value: (i) => boxCount(i.stock, i), numFmt: '#,##0.###', width: 20 },
        { header: 'Box Size', value: (i) => stockUnitLabel(i), width: 18 },
        { header: `${stockLabel} (qty)`, value: (i) => Number(i.stock) || 0, numFmt: '#,##0.###', width: 18 },
        { header: 'Stock Unit', value: (i) => unitOf(i) },
        { header: 'Low Stock', value: (i) => (isLowStock(i) ? 'Yes' : 'No') },
      ];
      if (isAdmin && !viewingBranch) {
        columns.push({ header: 'Branches', value: (i) => (i.branchStocks || []).map((b) => `${b.branchName}: ${formatStock(b.stock, i)}`).join('; '), width: 40 });
      }
      await exportXlsx({ fileName: `Stock_${stamp()}`, sheetName: 'Stock', columns, rows });
    } catch (err) {
      toast.error(err.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const openModal = (item = null) => {
    setImageFiles([]);
    apiFetch('/product/categories')
      .then((res) => { if (Array.isArray(res.data)) setCategories(res.data); })
      .catch(() => {});
    if (item) {
      setCurrentItem(item);
      // Edit always works on central stock, even while a branch's stock is being viewed
      const central = Number(item.centralStock ?? item.stock ?? 0);
      const loaded = {
        itemName: item.itemName || '',
        sku: item.sku || '',
        category: item.category || 'fruits',
        customCategory: '',
        price: item.price !== undefined ? item.price.toString() : '',
        priceBasis: 'box',
        kgPrice: '',
        gstIncluded: !!item.gstIncluded,
        stock: String(boxCount(central, item)),
        ...(() => {
          const b = boxFromItem(item);
          const n = boxCount(central, item);
          return { ...b, ...QTY_ENTRY, wTot: Number(b.wQty) > 0 && n > 0 ? String(r6n(Number(b.wQty) * n)) : '' };
        })(),
      };
      setFormData(loaded);
      setLoadedForm({ ...loaded, centralStock: central });
    } else {
      setCurrentItem(null);
      setLoadedForm(null);
      setFormData({
        itemName: '',
        sku: '',
        category: 'fruits',
        customCategory: '',
        price: '',
        priceBasis: 'box',
        kgPrice: '',
        gstIncluded: false,
        stock: '',
        ...EMPTY_BOX,
      });
    }
    setIsModalOpen(true);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => (name === 'stock' && currentItem ? totalsFromBox({ ...prev, stock: value }) : syncTotals({ ...prev, [name]: value })));
  };
  const updateForm = (patch) => setFormData((prev) => syncTotals({ ...prev, ...patch }));
  // Switch box contents between per-box and total entry, carrying the values across
  const setQtyBasis = (basis) => setFormData((prev) => {
    if (prev.qtyBasis === basis) return prev;
    if (basis === 'box') return { ...prev, qtyBasis: 'box' };
    const n = Number(prev.stock);
    const tots = Object.fromEntries(BOX_DIMS.filter((d) => d.key !== 'weight').map((d) => {
      const q = Number(prev[d.qty]);
      return [d.tot, q > 0 && n > 0 ? String(r6n(q * n)) : ''];
    }));
    return syncTotals({ ...prev, ...tots, qtyBasis: 'total' });
  });

  const handleFileChange = (e) => {
    if (e.target.files) {
      setImageFiles(Array.from(e.target.files).slice(0, 5)); // Cap at 5
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (formData.priceBasis === 'kg' && !(boxOf(formData).packWeight > 0)) {
      toast.error('Enter the total weight and no. of boxes to price per kg');
      return;
    }
    const price = boxPriceOf(formData);
    if (!formData.itemName.trim() || !formData.sku.trim() || !price || formData.stock === '') {
      toast.error('Please fill all required fields');
      return;
    }
    const category = (formData.category === CUSTOM ? formData.customCategory : formData.category).trim().toLowerCase();
    if (!category) {
      toast.error('Enter a category name');
      return;
    }
    const box = boxOf(formData);
    if (!box.dims.length) {
      toast.error('Enter what one box holds: weight, volume and/or pcs / scoops');
      return;
    }
    if (box.packCount && box.packCountUnit === 'pcs' && !Number.isInteger(box.packCount)) {
      toast.error('Pieces per box must be a whole number');
      return;
    }

    setSubmitting(true);
    const payload = new FormData();
    payload.append('itemName', formData.itemName.trim());
    if (!currentItem) payload.append('sku', formData.sku.trim().toUpperCase());
    payload.append('category', category);
    payload.append('price', price);
    payload.append('priceQty', String(box.priceQty));
    payload.append('unit', box.unit);
    payload.append('packWeight', String(box.packWeight));
    payload.append('packVolume', String(box.packVolume));
    payload.append('packCount', String(box.packCount));
    payload.append('packCountUnit', box.packCountUnit);
    payload.append('gstIncluded', formData.gstIncluded ? 'true' : 'false');
    // Stock is only sent when the box count or box contents were changed, together with the stock the form was
    // opened with: if a bill changed it meanwhile the server refuses (409) instead of overwriting the sale
    const stockChanged = !currentItem || !loadedForm || STOCK_FIELDS.some((k) => String(formData[k] ?? '') !== String(loadedForm[k] ?? ''));
    if (stockChanged) {
      payload.append('stock', String(fromPacks(formData.stock, box)));
      if (currentItem && loadedForm) payload.append('stockWas', String(loadedForm.centralStock));
    }
    // The box contents supersede the older single links
    payload.append('pieceGrams', '0');
    payload.append('gramsPerLitre', '0');
    
    imageFiles.forEach(file => {
      payload.append('images', file);
    });

    try {
      if (currentItem) {
        await apiFetch(`/product/update/${currentItem.sku}`, { method: 'PUT', body: payload });
      } else {
        await apiFetch('/product/add', { method: 'POST', body: payload });
      }
      toast.success(currentItem ? 'Product updated successfully' : 'Product added successfully');
      setIsModalOpen(false);
      fetchItems(page);
    } catch (err) {
      toast.error(err.message || 'Failed to save product');
    } finally {
      setSubmitting(false);
    }
  };

  const boxPrice = Number(boxPriceOf(formData)) || 0;
  // Switch the price input between per box and per kg, carrying the value across
  const setPriceBasis = (basis) => setFormData((prev) => {
    if (prev.priceBasis === basis) return prev;
    const kg = boxOf(prev).packWeight / 1000;
    if (basis === 'kg') {
      return { ...prev, priceBasis: 'kg', kgPrice: Number(prev.price) > 0 && kg > 0 ? String(r2n(Number(prev.price) / kg)) : prev.kgPrice };
    }
    return { ...prev, priceBasis: 'box', price: boxPriceOf(prev) || prev.price };
  });

  const handleDelete = async (sku) => {
    if (!window.confirm('Delete this product?')) return;
    try {
      await apiFetch(`/product/delete/${sku}`, { method: 'DELETE' });
      toast.success('Product deleted successfully');
      fetchItems(page);
    } catch (err) {
      toast.error(err.message || 'Failed to delete');
    }
  };

  const stockLabel = viewingBranch ? 'Branch stock' : isAdmin ? 'Central stock' : 'Stock';
  const from = total ? (page - 1) * LIMIT + 1 : 0;
  const to = Math.min(page * LIMIT, total);
  const filtersOn = Boolean(search.trim() || categoryFilter);
  const pageNumbers = (() => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const set = new Set([1, totalPages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= totalPages));
    const list = [...set].sort((a, b) => a - b);
    return list.flatMap((n, i) => (i && n - list[i - 1] > 1 ? ['…', n] : [n]));
  })();

  const stats = [
    { label: 'Total products', value: summary?.total, icon: Boxes, tone: 'bg-emerald-50 text-emerald-600' },
    { label: 'In stock', value: summary?.inStock, icon: PackageCheck, tone: 'bg-emerald-50 text-emerald-600' },
    { label: 'Low stock', value: summary?.lowStock, icon: AlertTriangle, tone: 'bg-amber-50 text-amber-600', hint: '5 packs or fewer' },
    { label: 'Out of stock', value: summary?.outOfStock, icon: PackageX, tone: 'bg-red-50 text-red-600' },
  ];

  return (
    <div className="animate-fade-in-up">
      <div className="mx-auto max-w-screen-2xl space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">
              {isAdmin ? 'Stock Management' : 'Branch Stock'}
            </h1>
            <p className="mt-1 text-sm sm:text-base text-gray-500">
              {isAdmin
                ? (viewingBranch ? `Showing stock held at ${branchName || 'branch'}` : 'Central stock and branch-wise distribution')
                : 'Stock available at your branch'}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={handleExport}
              disabled={exporting || loading || items.length === 0}
              className="h-11 px-5 inline-flex items-center gap-2 border border-gray-200 bg-white text-gray-700 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"
            >
              {exporting ? <Loader2 size={17} className="animate-spin" /> : <FileSpreadsheet size={17} />} Export
            </button>
            {isAdmin && (
              <button onClick={() => openModal()} className="h-11 px-5 inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold">
                <Plus size={18} /> Add item
              </button>
            )}
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {stats.map((s) => (
            <div key={s.label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 flex items-center gap-4">
              <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${s.tone}`}><s.icon size={22} /></div>
              <div className="min-w-0">
                <p className="text-2xl font-bold text-gray-900 tabular-nums leading-tight">{s.value ?? '—'}</p>
                <p className="text-xs sm:text-sm text-gray-500 truncate">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Table card */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {/* Toolbar */}
          <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by item name…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-11 pl-10 pr-4 border border-gray-200 bg-white text-sm outline-none placeholder:text-gray-400"
              />
            </div>
            <div className="grid grid-cols-2 lg:flex gap-3">
              <label className="relative">
                <Tag size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter by category"
                  className="w-full lg:w-48 h-11 pl-9 pr-3 border border-gray-200 bg-white text-sm capitalize outline-none"
                >
                  <option value="">All categories</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              {isAdmin && (
                <label className="relative">
                  <Building2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <select
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value)}
                    aria-label="Stock location"
                    className="w-full lg:w-56 h-11 pl-9 pr-3 border border-gray-200 bg-white text-sm outline-none"
                  >
                    <option value="central">Central stock</option>
                    {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                  </select>
                </label>
              )}
            </div>
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100 text-[11px] uppercase tracking-wider text-gray-500">
                  {isAdmin && (
                    <th className="w-12 pl-5 pr-2 py-3 text-left">
                      <input type="checkbox" checked={pageAllSelected} onChange={togglePage} aria-label="Select all on this page" className="w-4 h-4 align-middle" />
                    </th>
                  )}
                  <th className="px-4 py-3 text-left font-semibold">Product</th>
                  <th className="px-4 py-3 text-left font-semibold">Category</th>
                  <th className="px-4 py-3 text-right font-semibold">Price</th>
                  <th className="px-4 py-3 text-left font-semibold">{stockLabel}</th>
                  {isAdmin && !viewingBranch && <th className="px-4 py-3 text-left font-semibold">At branches</th>}
                  {isAdmin && <th className="pl-4 pr-5 py-3 text-right font-semibold">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      {isAdmin && <td className="pl-5 pr-2 py-4"><div className="w-4 h-4 bg-gray-100 rounded" /></td>}
                      <td className="px-4 py-4"><div className="flex items-center gap-3"><div className="w-11 h-11 bg-gray-100 rounded-xl" /><div className="space-y-2"><div className="h-3.5 w-40 bg-gray-100 rounded" /><div className="h-3 w-20 bg-gray-100 rounded" /></div></div></td>
                      <td className="px-4 py-4"><div className="h-6 w-20 bg-gray-100 rounded-full" /></td>
                      <td className="px-4 py-4"><div className="h-4 w-16 bg-gray-100 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-6 w-28 bg-gray-100 rounded-full" /></td>
                      {isAdmin && !viewingBranch && <td className="px-4 py-4"><div className="h-5 w-32 bg-gray-100 rounded" /></td>}
                      {isAdmin && <td className="pl-4 pr-5 py-4"><div className="h-9 w-40 bg-gray-100 rounded ml-auto" /></td>}
                    </tr>
                  ))
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-16 text-center">
                      <Boxes size={36} className="mx-auto text-gray-300" />
                      <p className="mt-3 font-semibold text-gray-700">{filtersOn ? 'No items match your filters' : 'No products yet'}</p>
                      {filtersOn ? (
                        <button onClick={() => { setSearch(''); setCategoryFilter(''); }} className="mt-2 text-sm font-semibold text-emerald-600 hover:underline">Clear filters</button>
                      ) : isAdmin && (
                        <button onClick={() => openModal()} className="mt-3 h-10 px-4 inline-flex items-center gap-2 bg-emerald-600 text-white text-sm font-semibold"><Plus size={16} /> Add your first item</button>
                      )}
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item._id} className={`align-middle transition-colors hover:bg-gray-50 ${selected[item.sku] ? 'bg-emerald-50/60' : ''}`}>
                      {isAdmin && (
                        <td className="pl-5 pr-2 py-3.5">
                          <input type="checkbox" checked={!!selected[item.sku]} onChange={() => toggleSelect(item)} aria-label={`Select ${item.itemName}`} className="w-4 h-4 align-middle" />
                        </td>
                      )}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <Thumb item={item} />
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate max-w-[260px]">{item.itemName}</p>
                            <p className="text-xs text-gray-500 font-mono mt-0.5">{item.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 text-xs font-medium capitalize">{item.category}</span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <p className="font-semibold text-gray-900 tabular-nums">₹{item.price?.toLocaleString('en-IN')}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {perLabel(item) && <span>{perLabel(item)} · </span>}
                          <span className={item.gstIncluded ? 'text-emerald-600 font-medium' : ''}>{item.gstIncluded ? 'incl. GST' : '+5% GST'}</span>
                        </p>
                      </td>
                      <td className="px-4 py-3.5"><StockBadge item={item} /></td>
                      {isAdmin && !viewingBranch && (
                        <td className="px-4 py-3.5">
                          {item.branchStocks?.length ? (
                            <div className="flex flex-wrap gap-1.5 max-w-[280px]">
                              {item.branchStocks.map((b) => (
                                <span key={b.branchId} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 text-xs">
                                  {b.branchName} <b className="text-gray-900 font-semibold">{formatStock(b.stock, item)}</b>
                                </span>
                              ))}
                            </div>
                          ) : <span className="text-xs text-gray-400">—</span>}
                        </td>
                      )}
                      {isAdmin && (
                        <td className="pl-4 pr-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <ActionBtn title="Add stock" onClick={() => openRestock(item)}><PackagePlus size={16} /></ActionBtn>
                            <ActionBtn title="Transfer" onClick={() => openTransfer(item)}><ArrowRightLeft size={16} /></ActionBtn>
                            <ActionBtn title="Edit" onClick={() => openModal(item)}><Edit size={16} /></ActionBtn>
                            <ActionBtn title="Delete" tone="red" onClick={() => handleDelete(item.sku)}><Trash2 size={16} /></ActionBtn>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden divide-y divide-gray-100">
            {loading ? (
              <div className="p-10 flex justify-center"><Loader2 className="animate-spin text-emerald-500" /></div>
            ) : items.length === 0 ? (
              <div className="py-12 px-6 text-center">
                <Boxes size={32} className="mx-auto text-gray-300" />
                <p className="mt-2 font-semibold text-gray-700">{filtersOn ? 'No items match your filters' : 'No products yet'}</p>
                {filtersOn && <button onClick={() => { setSearch(''); setCategoryFilter(''); }} className="mt-2 text-sm font-semibold text-emerald-600">Clear filters</button>}
              </div>
            ) : (
              items.map((item) => (
                <div key={item._id} className={`p-4 ${selected[item.sku] ? 'bg-emerald-50/60' : ''}`}>
                  <div className="flex items-start gap-3">
                    {isAdmin && <input type="checkbox" checked={!!selected[item.sku]} onChange={() => toggleSelect(item)} aria-label={`Select ${item.itemName}`} className="w-5 h-5 mt-3 flex-shrink-0" />}
                    <Thumb item={item} size="w-14 h-14" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-semibold text-gray-900 leading-snug">{item.itemName}</p>
                        <p className="font-semibold text-gray-900 tabular-nums whitespace-nowrap">₹{item.price?.toLocaleString('en-IN')}</p>
                      </div>
                      <div className="flex items-center justify-between gap-3 mt-0.5 text-xs text-gray-500">
                        <span className="truncate"><span className="font-mono">{item.sku}</span> · <span className="capitalize">{item.category}</span></span>
                        <span className="whitespace-nowrap">{perLabel(item)} {item.gstIncluded ? 'incl. GST' : '+GST'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 mt-3">
                    <StockBadge item={item} />
                    {isAdmin && (
                      <div className="flex items-center gap-1.5">
                        <ActionBtn title="Add stock" onClick={() => openRestock(item)}><PackagePlus size={16} /></ActionBtn>
                        <ActionBtn title="Transfer" onClick={() => openTransfer(item)}><ArrowRightLeft size={16} /></ActionBtn>
                        <ActionBtn title="Edit" onClick={() => openModal(item)}><Edit size={16} /></ActionBtn>
                        <ActionBtn title="Delete" tone="red" onClick={() => handleDelete(item.sku)}><Trash2 size={16} /></ActionBtn>
                      </div>
                    )}
                  </div>
                  {isAdmin && !viewingBranch && item.branchStocks?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {item.branchStocks.map((b) => (
                        <span key={b.branchId} className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 text-xs">{b.branchName} <b className="text-gray-900">{formatStock(b.stock, item)}</b></span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Footer / pagination */}
          {!loading && total > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-t border-gray-100 bg-gray-50">
              <p className="text-sm text-gray-500">
                Showing <span className="font-semibold text-gray-900">{from}–{to}</span> of <span className="font-semibold text-gray-900">{total}</span> products
              </p>
              {totalPages > 1 && (
                <nav className="flex items-center gap-1" aria-label="Pagination">
                  <button disabled={page <= 1} onClick={() => fetchItems(page - 1)} aria-label="Previous page"
                    className="w-9 h-9 inline-flex items-center justify-center border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 disabled:opacity-40">
                    <ChevronLeft size={16} />
                  </button>
                  {pageNumbers.map((n, i) => n === '…'
                    ? <span key={`g${i}`} className="w-9 text-center text-gray-400">…</span>
                    : (
                      <button key={n} onClick={() => fetchItems(n)} aria-current={n === page ? 'page' : undefined}
                        className={`min-w-9 h-9 px-2 text-sm font-semibold tabular-nums ${n === page ? 'bg-emerald-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
                        {n}
                      </button>
                    ))}
                  <button disabled={page >= totalPages} onClick={() => fetchItems(page + 1)} aria-label="Next page"
                    className="w-9 h-9 inline-flex items-center justify-center border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 disabled:opacity-40">
                    <ChevronRight size={16} />
                  </button>
                </nav>
              )}
            </div>
          )}
        </div>
      </div>

      {isAdmin && selectedItems.length > 0 && !bulkOpen && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 z-40 flex items-center gap-3 pl-5 pr-2 py-2 rounded-full bg-emerald-800 text-white sb-keep-shadow" style={{ boxShadow: '0 0 6px rgba(0,0,0,.24), 0 8px 12px rgba(0,0,0,.14)' }}>
          <span className="text-sm font-semibold whitespace-nowrap">{selectedItems.length} selected</span>
          <button onClick={() => setSelected({})} className="px-3 py-2 text-sm text-white/70 hover:text-white">Clear</button>
          <button onClick={openBulk} className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-emerald-500 text-sm font-semibold hover:bg-emerald-100">
            <Layers size={16} /> Bulk transfer
          </button>
        </div>
      )}

      {bulkOpen && createPortal(
        <div className="fixed inset-0 backdrop-blur-sm bg-black/30 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleBulkTransfer} className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-start justify-between p-6 border-b border-gray-100">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Bulk transfer</h2>
                <p className="text-sm text-gray-500">{selectedItems.length} products · one action, all-or-nothing</p>
              </div>
              <button type="button" onClick={() => setBulkOpen(false)} aria-label="Close" className="p-2 text-gray-400 hover:bg-gray-100"><X size={20} /></button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-full text-sm font-medium">
                {[['to_branch', 'Central → Branch'], ['to_central', 'Branch → Central']].map(([v, l]) => (
                  <button type="button" key={v} onClick={() => setBulk({ ...bulk, direction: v, qty: {} })}
                    className={`py-2 ${bulk.direction === v ? 'bg-white shadow text-emerald-600' : 'text-gray-600'}`}>{l}</button>
                ))}
              </div>

              <select value={bulk.branchId} onChange={(e) => setBulk({ ...bulk, branchId: e.target.value, qty: {} })}
                className="w-full h-12 px-4 border border-gray-200 outline-none">
                {branches.length === 0 && <option value="">No branches yet</option>}
                {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
              </select>

              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">Quantities</span>
                <button type="button" onClick={fillMax} className="text-sm font-semibold text-emerald-500 hover:text-emerald-600">Fill all with max available</button>
              </div>

              <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl">
                {bulkLines.map(({ item, quantity, available }) => {
                  const over = quantity > available;
                  return (
                    <div key={item.sku} className="flex items-center gap-3 p-3">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-gray-900 truncate">{item.itemName}</div>
                        <div className={`text-xs ${over ? 'text-red-600' : 'text-gray-500'}`}>
                          {over ? 'Exceeds available: ' : 'Available: '}{formatStock(available, item)}
                        </div>
                      </div>
                      {/* The unit stays visible beside the box (a placeholder was cut off and vanished once typed) */}
                      <div className="flex flex-col items-end shrink-0">
                        <div className={`flex items-stretch h-10 border rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500/30 ${over ? 'border-red-400' : 'border-gray-200 focus-within:border-emerald-500'}`}>
                          <input type="number" min="0" step={unitOf(item) === 'pcs' && priceQtyOf(item) === 1 ? '1' : '0.001'} value={bulk.qty[item.sku] ?? ''}
                            onChange={(e) => setBulk({ ...bulk, qty: { ...bulk.qty, [item.sku]: e.target.value } })}
                            placeholder="0" inputMode="decimal"
                            aria-label={`Total ${unitOf(item)} of ${item.itemName}`}
                            className="w-20 px-3 outline-none text-right tabular-nums bg-transparent" />
                          <span className="flex items-center px-2.5 bg-gray-50 border-l border-gray-200 text-xs font-semibold text-gray-600 whitespace-nowrap">
                            {unitOf(item)}
                          </span>
                        </div>
                        <span className="mt-1 text-[11px] text-gray-500 whitespace-nowrap tabular-nums">
                          {isPacked(item)
                            ? (quantity > 0 ? `≈ ${Math.round(toPacks(quantity, item) * 10) / 10} packs` : 'total weight')
                            : '\u00a0'}
                        </span>
                      </div>
                      <button type="button" onClick={() => toggleSelect(item)} aria-label={`Remove ${item.itemName}`} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50"><X size={16} /></button>
                    </div>
                  );
                })}
                {bulkLines.length === 0 && <div className="p-6 text-center text-gray-400 text-sm">No products selected</div>}
              </div>
            </div>

            <div className="p-4 border-t border-gray-100">
              <button type="submit" disabled={submitting || !bulkReady}
                className="w-full h-12 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold disabled:opacity-50">
                {submitting ? 'Transferring...' : `Transfer ${bulkLines.filter((l) => l.quantity > 0).length} product${bulkLines.filter((l) => l.quantity > 0).length === 1 ? '' : 's'}`}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {restockItem && createPortal(
        <div className="fixed inset-0 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <form onSubmit={handleRestock} className="bg-white rounded-3xl shadow-2xl border border-gray-100 max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Add Stock</h2>
                <p className="text-sm text-gray-500">{restockItem.itemName} · Central now: {formatStock(restockItem.centralStock ?? restockItem.stock, restockItem)}</p>
              </div>
              <button type="button" onClick={() => setRestockItem(null)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400"><X size={20} /></button>
            </div>
            <div>
              <label htmlFor="restock-qty" className="block text-sm font-semibold mb-2 text-gray-700">
                Number of boxes{byWeightOk(restockItem) ? '' : ` (${stockUnitLabel(restockItem)})`}
              </label>
              <input id="restock-qty" type="number" min={isPacked(restockItem) ? '1' : '0'} autoFocus
                inputMode={isPacked(restockItem) ? 'numeric' : 'decimal'}
                step={isPacked(restockItem) || unitOf(restockItem) === 'pcs' ? '1' : '0.001'}
                value={restockQty} onChange={(e) => setRestockQty(e.target.value)}
                className="w-full h-12 px-4 rounded-xl border border-gray-200 focus:border-emerald-500 outline-none" />
            </div>
            {byWeightOk(restockItem) && (
              <div>
                <label htmlFor="restock-weight" className="block text-sm font-semibold mb-2 text-gray-700">Total weight</label>
                <div className="flex gap-2">
                  <input id="restock-weight" type="number" min="0" step="0.001" inputMode="decimal"
                    value={restockWeight} onChange={(e) => setRestockWeight(e.target.value)}
                    className="flex-1 min-w-0 h-12 px-4 rounded-xl border border-gray-200 focus:border-emerald-500 outline-none" />
                  <select value={restockWUnit} onChange={(e) => setRestockWUnit(e.target.value)} aria-label="Weight unit"
                    className="h-12 px-3 rounded-xl border border-gray-200 bg-white font-semibold text-gray-700 outline-none focus:border-emerald-500">
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                  </select>
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  {isPacked(restockItem)
                    ? <>{restockPreview(restockItem) || (['kg', 'g'].includes(unitOf(restockItem))
                        ? <>Optional: without it each box adds today's {formatQty(priceQtyOf(restockItem), unitOf(restockItem))}. With it, the exact weight is added and the box size becomes the average box.</>
                        : <>For reference only: each box adds today's {formatQty(priceQtyOf(restockItem), unitOf(restockItem))}.</>)}</>
                    : 'Stock is added by this weight.'}
                </p>
              </div>
            )}
            <button type="submit" disabled={submitting}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold disabled:opacity-60">
              {submitting ? 'Adding...' : 'Add Stock'}
            </button>
          </form>
        </div>,
        document.body
      )}

      {transferItem && createPortal(
        <div className="fixed inset-0 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <form onSubmit={handleTransfer} className="bg-white rounded-3xl shadow-2xl border border-gray-100 max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Transfer Stock</h2>
                <p className="text-sm text-gray-500">{transferItem.itemName} · Central: {formatStock(transferItem.centralStock ?? transferItem.stock, transferItem)}</p>
              </div>
              <button type="button" onClick={() => setTransferItem(null)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400"><X size={20} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl text-sm font-medium">
              {[['to_branch', 'Central → Branch'], ['to_central', 'Branch → Central']].map(([v, l]) => (
                <button type="button" key={v} onClick={() => setTransfer({ ...transfer, direction: v })}
                  className={`py-2 rounded-lg ${transfer.direction === v ? 'bg-white shadow text-emerald-700' : 'text-gray-600'}`}>{l}</button>
              ))}
            </div>
            <select value={transfer.branchId} onChange={(e) => setTransfer({ ...transfer, branchId: e.target.value })}
              className="w-full h-12 px-4 rounded-xl border border-gray-200 focus:border-emerald-500 outline-none">
              {branches.length === 0 && <option value="">No branches yet</option>}
              {branches.map((b) => {
                const held = transferItem.branchStocks?.find((x) => x.branchId === b._id)?.stock || 0;
                return <option key={b._id} value={b._id}>{b.name} (has {formatStock(held, transferItem)})</option>;
              })}
            </select>
            {(() => {
              const unit = unitOf(transferItem);
              const available = transferAvailable();
              const qty = Number(transfer.quantity) || 0;
              const over = qty > r3(available) + 0.0005;
              return (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="transfer-qty" className="text-sm font-semibold text-gray-700">Total {unit === 'pcs' ? 'quantity' : 'weight'} to transfer</label>
                    <button type="button" onClick={() => setTransfer({ ...transfer, quantity: String(r3(available)) })}
                      className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">Max {formatQty(r3(available), unit)}</button>
                  </div>
                  <div className={`flex items-stretch h-12 rounded-xl border overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500/30 ${over ? 'border-red-400' : 'border-gray-200 focus-within:border-emerald-500'}`}>
                    <input id="transfer-qty" type="number" min="0" inputMode="decimal" autoFocus
                      step={unit === 'pcs' ? '1' : '0.001'} value={transfer.quantity}
                      onChange={(e) => setTransfer({ ...transfer, quantity: e.target.value })}
                      placeholder="0"
                      className="flex-1 min-w-0 px-4 outline-none tabular-nums bg-transparent" />
                    <span className="flex items-center px-4 bg-gray-50 border-l border-gray-200 text-sm font-semibold text-gray-600">{unit}</span>
                  </div>
                  <p className={`mt-1.5 text-xs ${over ? 'text-red-600' : 'text-gray-500'}`}>
                    {over ? `Only ${formatQty(r3(available), unit)} available` : `Available: ${formatQty(r3(available), unit)}`}
                    {isPacked(transferItem) && qty > 0 && !over && ` · ≈ ${Math.round(toPacks(qty, transferItem) * 10) / 10} packs of ${formatQty(priceQtyOf(transferItem), unit)}`}
                  </p>
                </div>
              );
            })()}
            <button type="submit" disabled={submitting}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold disabled:opacity-60">
              {submitting ? 'Transferring...' : 'Transfer'}
            </button>
          </form>
        </div>,
        document.body
      )}

      {isModalOpen && createPortal(
        <div className="fixed inset-0 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all animate-fade-in">
          <div className="bg-white/80 backdrop-blur-2xl rounded-3xl shadow-2xl border border-white/60 max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-zoom-in">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{currentItem ? 'Edit Product' : 'Add New Product'}</h2>
                <p className="text-sm text-gray-500 mt-1">Enter details to {currentItem ? 'update' : 'create'} inventory item</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-900 transition-all">
                <X size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar">
              <form onSubmit={handleSubmit} className="p-6 space-y-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold mb-2 text-gray-700">Product Name</label>
                    <div className="relative group">
                      <input 
                        type="text" 
                        name="itemName" 
                        value={formData.itemName} 
                        onChange={handleInputChange} 
                        required 
                        placeholder="e.g. Red Delicious Apples"
                        className="w-full h-12 px-4 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all placeholder:text-gray-400 shadow-sm group-hover:border-gray-300" 
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold mb-2 text-gray-700">SKU Code</label>
                      <input 
                        type="text" 
                        name="sku" 
                        value={formData.sku} 
                        onChange={handleInputChange} 
                        disabled={!!currentItem} 
                        required 
                        placeholder="AUTO-GEN"
                        className="w-full h-12 px-4 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all disabled:bg-gray-50 disabled:text-gray-400 uppercase font-mono shadow-sm" 
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-2 text-gray-700">Category</label>
                      <div className="relative">
                        <select 
                          name="category" 
                          value={formData.category} 
                          onChange={handleInputChange} 
                          className="w-full h-12 px-4 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none bg-white capitalize appearance-none shadow-sm cursor-pointer"
                        >
                          {[...new Set([...categories, formData.category])].filter((c) => c && c !== CUSTOM).map(c => <option key={c} value={c}>{c}</option>)}
                          <option value={CUSTOM}>+ Custom category…</option>
                        </select>
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                          <Plus size={16} className="rotate-45" />
                        </div>
                      </div>
                      {formData.category === CUSTOM && (
                        <input
                          type="text"
                          name="customCategory"
                          value={formData.customCategory}
                          onChange={handleInputChange}
                          required
                          maxLength={50}
                          autoFocus
                          placeholder="e.g. Ice Creams"
                          className="mt-2 w-full h-12 px-4 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all placeholder:text-gray-400 shadow-sm"
                        />
                      )}
                    </div>
                  </div>

                  {(() => {
                    const box = boxOf(formData);
                    const draft = { ...box, price: boxPrice };
                    const fmt = (v) => `₹${Number(v.toFixed(2)).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
                    const cWord = formData.cUnit === 'scoop' ? 'scoop' : 'pc';
                    const isTotal = formData.qtyBasis === 'total';
                    const l = linksOf(draft, billingCfg);
                    const tiles = [
                      ['kg', '1 kg'], ['ltr', '1 ltr'], [formData.cUnit, `1 ${cWord}`],
                    ].map(([u, label]) => ({ u, label, v: draft.price > 0 ? pricePer(u, draft, billingCfg) : null }));
                    return (
                      <>
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <label className="block text-sm font-semibold text-gray-700">{isTotal ? 'All boxes hold (total)' : 'One box / pack holds'}</label>
                            <div role="radiogroup" aria-label="Box contents entered as" className="flex h-7 p-0.5 rounded-lg bg-gray-100">
                              {[['box', 'Per box'], ['total', 'Total']].map(([v, lbl]) => (
                                <button key={v} type="button" role="radio" aria-checked={formData.qtyBasis === v}
                                  onClick={() => setQtyBasis(v)}
                                  className={`px-2.5 rounded-md text-xs font-semibold transition-colors ${formData.qtyBasis === v ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
                                  {lbl}
                                </button>
                              ))}
                            </div>
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5 mb-2">
                            {isTotal
                              ? 'Enter the total for all boxes and the number of boxes — per box = total ÷ no. of boxes.'
                              : 'Weight is the total for all boxes (per box = total ÷ boxes in stock). Fill in all three for the most accurate stock across Retail, Events (litres) and Stalls (scoops / pcs). Price and stock below are per box.'}
                          </p>
                          {isTotal && (
                            <div className="mb-2">
                              <label htmlFor="box-count" className="block text-xs font-semibold mb-1 text-gray-700">No. of boxes</label>
                              <input id="box-count" type="number" inputMode="decimal" name="stock" value={formData.stock} onChange={handleInputChange} min="0" step="1"
                                placeholder="e.g. 10"
                                className="w-full h-12 px-4 rounded-xl border border-gray-200 bg-white text-base font-semibold text-gray-900 placeholder:font-normal placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all shadow-sm" />
                            </div>
                          )}
                          <div className="rounded-2xl border border-gray-200 bg-white divide-y divide-gray-100 overflow-hidden">
                            {BOX_DIMS.map((d) => {
                              const on = Number(formData[d.qty]) > 0;
                              const rowTotal = isTotalDim(formData, d);
                              const entered = rowTotal ? formData[d.tot] : formData[d.qty];
                              const tracked = box.track === d.key;
                              const unitWord = formData[d.unit] === 'scoop' ? 'scoops' : formData[d.unit];
                              return (
                                <div key={d.key} className={`p-3 sm:p-4 transition-colors ${tracked ? 'bg-emerald-50/70' : ''}`}>
                                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                    <span className="text-sm font-semibold text-gray-800">{d.label}{rowTotal && !isTotal ? ' (total, all boxes)' : ''}</span>
                                    {tracked ? (
                                      <span className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full bg-emerald-700 text-white text-xs font-semibold">
                                        <Check size={13} /> Stock tracked in {unitWord}
                                      </span>
                                    ) : (
                                      <button type="button" disabled={!on} onClick={() => setFormData((prev) => ({ ...prev, track: d.key }))}
                                        className={`px-2.5 h-7 rounded-full border text-xs font-semibold transition-colors ${on ? 'border-emerald-600 text-emerald-700 hover:bg-emerald-50' : 'border-gray-200 text-gray-400 cursor-not-allowed'}`}>
                                        {on ? `Track stock in ${unitWord}` : 'Enter a value to track'}
                                      </button>
                                    )}
                                  </div>
                                  <div className="flex gap-2">
                                    <input type="number" inputMode="decimal" min="0" step={d.key === 'count' && formData.cUnit === 'pcs' ? '1' : '0.001'} value={entered}
                                      onChange={(e) => updateForm({ [rowTotal ? d.tot : d.qty]: e.target.value })}
                                      placeholder={rowTotal ? `Total ${d.label.toLowerCase()}` : `${d.label} per box`} aria-label={rowTotal ? `Total ${d.label.toLowerCase()}` : `${d.label} per box`}
                                      className="flex-1 min-w-0 h-12 px-4 rounded-xl border border-gray-200 bg-white text-base font-semibold text-gray-900 placeholder:font-normal placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all shadow-sm" />
                                    <div role="radiogroup" aria-label={`${d.label} unit`} className="flex shrink-0 h-12 p-1 rounded-xl bg-gray-100">
                                      {d.units.map(([v, lbl]) => (
                                        <button key={v} type="button" role="radio" aria-checked={formData[d.unit] === v}
                                          onClick={() => setFormData((prev) => ({ ...prev, [d.unit]: v }))}
                                          className={`min-w-[3rem] px-3 rounded-lg text-sm font-semibold transition-colors ${formData[d.unit] === v ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
                                          {lbl}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                  <div className="mt-2 flex flex-wrap gap-1.5">
                                    {rowTotal && Number(formData[d.tot]) > 0 && (
                                      <span className="px-2.5 h-7 inline-flex items-center rounded-full bg-emerald-50 text-xs font-medium text-emerald-800">
                                        {Number(formData.stock) > 0
                                          ? `${formatQty(r3n(Number(formData[d.tot])), formData[d.unit])} ÷ ${formatQty(Number(formData.stock))} boxes = ${r3n(Number(formData[d.qty]))} ${unitWord} per box`
                                          : `Enter the no. of boxes${isTotal ? '' : ' (stock below)'} to get per box`}
                                      </span>
                                    )}
                                    {rowTotal && formData[d.tot] === '' && on && (
                                      <span className="px-2.5 h-7 inline-flex items-center rounded-full bg-gray-100 text-xs font-medium text-gray-700">
                                        {r3n(Number(formData[d.qty]))} {unitWord} per box
                                      </span>
                                    )}
                                    {!rowTotal && (d.chips[formData[d.unit]] || []).map((q) => (
                                      <button key={q} type="button" onClick={() => setFormData((prev) => ({ ...prev, [d.qty]: String(q) }))}
                                        className={`px-2.5 h-7 rounded-full text-xs font-medium border transition-colors ${Number(formData[d.qty]) === q ? 'bg-gray-900 border-gray-900 text-white' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-400'}`}>
                                        {q} {unitWord}
                                      </button>
                                    ))}
                                    {(rowTotal ? Number(formData[d.tot]) > 0 || on : on) && (
                                      <button type="button" onClick={() => updateForm({ [d.qty]: '', [d.tot]: '' })}
                                        className="px-2.5 h-7 rounded-full text-xs font-medium text-gray-400 hover:text-red-600">
                                        Clear
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          {box.dims.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {box.packWeight > 0 && box.packVolume > 0 && (
                                <span className="px-2.5 py-1 rounded-full bg-gray-100 text-xs font-medium text-gray-700">1 ltr = {r3n(l.gpl)} g</span>
                              )}
                              {box.packCount > 0 && (box.packWeight > 0 || box.packVolume > 0) && (
                                <span className="px-2.5 py-1 rounded-full bg-gray-100 text-xs font-medium text-gray-700">
                                  1 {cWord} = {r3n(formData.cUnit === 'scoop' ? l.scoopGrams : l.pieceGrams)} g{box.packVolume > 0 ? ` = ${r3n(box.packVolume / box.packCount)} ml` : ''}
                                </span>
                              )}
                              {box.dims.length < 3 && (
                                <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
                                  Missing {BOX_DIMS.filter((d) => !box.dims.includes(d)).map((d) => d.label.toLowerCase()).join(' & ')} — shop defaults used
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <label htmlFor="product-price" className="text-sm font-semibold text-gray-700">Price (₹)</label>
                              <div role="radiogroup" aria-label="Price entered per" className="flex h-7 p-0.5 rounded-lg bg-gray-100">
                                {[['box', 'per box'], ['kg', 'per kg']].map(([v, lbl]) => {
                                  const off = v === 'kg' && !(box.packWeight > 0) && formData.priceBasis !== 'kg';
                                  return (
                                    <button key={v} type="button" role="radio" aria-checked={formData.priceBasis === v} disabled={off}
                                      title={off ? 'Enter the total weight and no. of boxes first' : undefined}
                                      onClick={() => setPriceBasis(v)}
                                      className={`px-2.5 rounded-md text-xs font-semibold transition-colors ${formData.priceBasis === v ? 'bg-white text-emerald-700 shadow-sm' : off ? 'text-gray-300 cursor-not-allowed' : 'text-gray-500 hover:text-gray-800'}`}>
                                      {lbl}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                            <input id="product-price" type="number" name={formData.priceBasis === 'kg' ? 'kgPrice' : 'price'}
                              value={formData.priceBasis === 'kg' ? formData.kgPrice : formData.price} onChange={handleInputChange} required min="0" step="0.01"
                              placeholder={formData.priceBasis === 'kg' ? 'Price for 1 kg' : 'Price for one box'}
                              className="w-full h-12 px-4 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all shadow-sm" />
                            {formData.priceBasis === 'kg' && (
                              <p className="mt-1 text-xs text-gray-500">
                                {box.packWeight > 0
                                  ? (boxPrice > 0 ? `= ${fmt(boxPrice)} per box (${formatQty(r3n(box.packWeight / 1000), 'kg')})` : `Box weight: ${formatQty(r3n(box.packWeight / 1000), 'kg')}`)
                                  : <span className="text-amber-700">Enter the total weight and no. of boxes to price per kg</span>}
                              </p>
                            )}
                          </div>
                          <div>
                            <label className="block text-sm font-semibold mb-2 text-gray-700">{currentItem ? 'Stock' : 'Initial Stock'} (boxes)</label>
                            <input type="number" name="stock" value={formData.stock} onChange={handleInputChange} required min="0"
                              step={box.unit === 'pcs' && box.priceQty === 1 ? '1' : '0.001'}
                              className="w-full h-12 px-4 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all shadow-sm" />
                            {Number(formData.stock) > 0 && box.dims.length > 0 && (
                              <p className="mt-1 text-xs text-gray-500">
                                = {[
                                  box.packWeight > 0 && formatQty(r3n((Number(formData.stock) * box.packWeight) / 1000), 'kg'),
                                  box.packVolume > 0 && formatQty(r3n((Number(formData.stock) * box.packVolume) / 1000), 'ltr'),
                                  box.packCount > 0 && `${formatQty(r3n(Number(formData.stock) * box.packCount))} ${formData.cUnit === 'scoop' ? 'scoops' : 'pcs'}`,
                                ].filter(Boolean).join(' = ')}
                              </p>
                            )}
                          </div>
                        </div>

                        {draft.price > 0 && box.dims.length > 0 && (
                          <div className="p-4 rounded-xl border border-gray-200 bg-gray-50">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm font-semibold text-gray-700">Calculated prices</span>
                              <span className="text-[11px] text-gray-500">{formData.gstIncluded ? 'incl. GST' : '+5% GST at billing'}</span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              <div className="min-w-0 px-3 py-2 rounded-lg border bg-white border-emerald-500">
                                <div className="text-[11px] text-gray-500">Price per box</div>
                                <div className="text-sm font-bold text-gray-900">{fmt(draft.price)}</div>
                              </div>
                              {tiles.map((t) => (
                                <div key={t.label} className="min-w-0 px-3 py-2 rounded-lg border bg-white border-gray-200">
                                  <div className="text-[11px] text-gray-500">Price per {t.label}</div>
                                  <div className={`text-sm font-bold ${t.v === null ? 'text-gray-400' : 'text-gray-900'}`}>{t.v === null ? '—' : fmt(t.v)}</div>
                                  {t.v === null && <div className="text-[10px] text-gray-400 leading-tight">Add box weight or volume</div>}
                                </div>
                              ))}
                            </div>
                            <p className="mt-2 text-[11px] text-gray-500">Retail (any unit), Events (₹/ltr) and Stalls (₹/{cWord}) all bill from these same rates.</p>
                          </div>
                        )}
                      </>
                    );
                  })()}

                  <label className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${formData.gstIncluded ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
                    <input
                      type="checkbox"
                      checked={formData.gstIncluded}
                      onChange={(e) => setFormData((prev) => ({ ...prev, gstIncluded: e.target.checked }))}
                      className="mt-1 w-5 h-5 flex-shrink-0"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-gray-900">Price includes GST</span>
                      <span className="block text-xs text-gray-500 mt-0.5">
                        {formData.gstIncluded
                          ? 'Customers pay exactly this price. The 5% GST is already inside it, so nothing is added at billing.'
                          : 'Leave unticked if the price is before GST. 5% GST is added on top at billing.'}
                      </span>
                      {boxPrice > 0 && (
                        <span className="block text-xs font-semibold text-emerald-700 mt-1.5">
                          {formData.gstIncluded
                            ? `Customer pays ₹${boxPrice.toLocaleString('en-IN')} per box (includes ₹${((boxPrice * 5) / 105).toFixed(2)} GST)`
                            : `Customer pays ₹${(boxPrice * 1.05).toFixed(2)} per box (₹${boxPrice.toLocaleString('en-IN')} + ₹${(boxPrice * 0.05).toFixed(2)} GST)`}
                        </span>
                      )}
                    </span>
                  </label>

                  <div>
                    <label className="block text-sm font-semibold mb-2 text-gray-700">Product Images</label>
                    <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-200 border-dashed rounded-2xl hover:border-emerald-400 transition-colors bg-gray-50 group cursor-pointer relative">
                      <div className="space-y-1 text-center">
                        <ImageIcon className="mx-auto h-12 w-12 text-gray-400 group-hover:text-emerald-500 transition-colors" />
                        <div className="flex text-sm text-gray-600">
                          <span className="relative cursor-pointer bg-white rounded-md font-medium text-emerald-600 hover:text-emerald-500">
                            Upload files
                          </span>
                          <p className="pl-1">or drag and drop</p>
                        </div>
                        <p className="text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
                        {imageFiles.length > 0 && (
                          <p className="text-sm font-semibold text-emerald-600 mt-2">
                            {imageFiles.length} file(s) selected
                          </p>
                        )}
                      </div>
                      <input 
                        type="file" 
                        multiple 
                        accept="image/*" 
                        onChange={handleFileChange} 
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                      />
                    </div>
                  </div>
                </div>
              </form>
            </div>

            <div className="p-6 border-t border-white/60 bg-gray-50/60 flex items-center justify-end gap-3">
              <button 
                type="button" 
                onClick={() => setIsModalOpen(false)} 
                className="px-6 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-semibold hover:bg-white transition-all shadow-sm"
              >
                Cancel
              </button>
              <button 
                onClick={handleSubmit}
                disabled={submitting} 
                className="px-8 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all shadow-lg shadow-emerald-200 disabled:opacity-60 flex items-center gap-2"
              >
                {submitting ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  currentItem ? 'Update Product' : 'Create Product'
                )}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
