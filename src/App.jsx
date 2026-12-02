import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { lynkApi } from './services/lynkApi';
import { matchCatalogItem } from './data/productCatalog';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import CollectionSection, { classifyBlock } from './components/CollectionSection';
import ProductModal from './components/ProductModal';
import CartDrawer from './components/CartDrawer';
import CheckoutModal from './components/CheckoutModal';
import OrderTrackerModal from './components/OrderTrackerModal';
import Footer from './components/Footer';

export default function App() {
  const [blocks, setBlocks] = useState([]);
  const [loadingBlocks, setLoadingBlocks] = useState(true);
  const [blocksError, setBlocksError] = useState('');
  const [apiConnected, setApiConnected] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [sortBy, setSortBy] = useState('featured');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [wishlist, setWishlist] = useState([]);

  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeBlock, setActiveBlock] = useState(null);
  const [modalNotice, setModalNotice] = useState('');
  const [checkoutItems, setCheckoutItems] = useState(null);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3400);
  };

  const loadBlocks = async () => {
    setLoadingBlocks(true);
    setBlocksError('');
    try {
      const res = await lynkApi.listBlocks();
      setBlocks(res.data?.items || []);
      setApiConnected(true);
    } catch (err) {
      setBlocksError(err.message || 'Gagal mengambil data produk');
      setApiConnected(false);
    } finally {
      setLoadingBlocks(false);
    }
  };

  useEffect(() => {
    loadBlocks();
  }, []);

  const filteredBlocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qWords = q ? q.split(/\s+/) : [];

    let list = blocks.filter((item) => {
      const catalog = matchCatalogItem(item);
      const searchable = `${item.name || ''} ${catalog?.category || ''} ${catalog?.description || ''}`.toLowerCase();
      const matchSearch =
        qWords.length === 0 || qWords.every((word) => searchable.includes(word));

      const matchCat =
        selectedCategory === 'Semua' || classifyBlock(item) === selectedCategory;

      return matchSearch && matchCat;
    });

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => (a.price || 0) - (b.price || 0));
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => (b.price || 0) - (a.price || 0));
    }
    return list;
  }, [blocks, selectedCategory, sortBy, searchQuery]);

  const toggleWishlist = (id) => {
    setWishlist((prev) => {
      const exists = prev.includes(id);
      showToast(exists ? 'Dihapus dari daftar keinginan' : 'Disimpan ke daftar keinginan');
      return exists ? prev.filter((item) => item !== id) : [...prev, id];
    });
  };

  const selectionToCartItem = (sel) => {
    const catalog = matchCatalogItem(sel.block);
    const unitPrice = sel.variant
      ? sel.variant.price
      : sel.block.price || catalog?.salePrice || 0;
    const combination = sel.variant?.combination || null;
    const key = `${sel.block.block_id}::${combination || 'default'}`;
    const localThumb = catalog?.images?.[0] || sel.block.image_url;
    return {
      key,
      block: {
        ...sel.block,
        name: catalog?.name || sel.block.name,
        image_url: localThumb,
      },
      combination,
      quantity: sel.quantity || 1,
      unitPrice,
      addons: sel.addons || [],
      customAnswers: sel.customAnswers || [],
    };
  };

  const handleAddToCart = (selection) => {
    const newItem = selectionToCartItem(selection);
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.key === newItem.key);
      if (idx > -1) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: updated[idx].quantity + newItem.quantity,
        };
        return updated;
      }
      return [...prev, newItem];
    });
    showToast(`${newItem.block.name} ditambahkan ke keranjang`);
    setCartOpen(true);
  };

  const handleDirectCheckout = (selection) => {
    const item = selectionToCartItem(selection);
    setCheckoutItems([item]);
  };

  // Wajib memilih ukuran terlebih dahulu sebelum masuk keranjang atau checkout
  const openForSizeSelection = (block, actionLabel) => {
    setModalNotice(`Silakan pilih ukuran produk terlebih dahulu sebelum ${actionLabel}.`);
    setActiveBlock(block);
  };

  const updateQty = (key, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeItem = (key) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div>
      <Navbar
        cartCount={totalItems}
        wishlistCount={wishlist.length}
        onOpenCart={() => setCartOpen(true)}
        onOpenOrderTracker={() => setTrackerOpen(true)}
        searchOpen={searchOpen}
        setSearchOpen={setSearchOpen}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        apiConnected={apiConnected}
      />

      <main>
        <Hero />
        <CollectionSection
          blocks={filteredBlocks}
          loading={loadingBlocks}
          error={blocksError}
          onReload={loadBlocks}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          sortBy={sortBy}
          setSortBy={setSortBy}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onSelectBlock={(block) => {
            setModalNotice('');
            setActiveBlock(block);
          }}
          onQuickAdd={(block) => openForSizeSelection(block, 'memasukkan ke keranjang')}
          onQuickBuy={(block) => openForSizeSelection(block, 'melakukan pembelian')}
        />
      </main>

      <Footer onOpenOrderTracker={() => setTrackerOpen(true)} />

      <ProductModal
        block={activeBlock}
        initialNotice={modalNotice}
        onClose={() => {
          setActiveBlock(null);
          setModalNotice('');
        }}
        onAddToCart={handleAddToCart}
        onDirectCheckout={handleDirectCheckout}
      />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQty={updateQty}
        onRemoveItem={removeItem}
        onClearCart={() => setCart([])}
        onStartDirectCheckout={(items) => {
          setCartOpen(false);
          setCheckoutItems(items);
        }}
        onNotify={showToast}
      />

      <CheckoutModal
        isOpen={Boolean(checkoutItems)}
        onClose={() => setCheckoutItems(null)}
        items={checkoutItems}
        onOrderCreated={() => {
          setCart([]);
        }}
        onNotify={showToast}
      />

      <OrderTrackerModal
        isOpen={trackerOpen}
        onClose={() => setTrackerOpen(false)}
      />

      {toast && (
        <div className="toast">
          <Sparkles size={15} color="#DFC388" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
