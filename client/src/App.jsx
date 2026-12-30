import { useEffect, useState } from 'react';
import './App.css';

const GATEWAY_URL = import.meta.env.VITE_GATEWAY_URL || 'http://localhost:5000/api';

const formatINR = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);

export default function App() {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    const [prodRes, ordRes] = await Promise.all([
      fetch(`${GATEWAY_URL}/products`),
      fetch(`${GATEWAY_URL}/orders`),
    ]);
    setProducts(await prodRes.json());
    setOrders(await ordRes.json());
  };

  useEffect(() => {
    fetchData();
  }, []);

  const addToCart = (product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const updateQuantity = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const checkout = async () => {
    setLoading(true);
    try {
      for (const item of cart) {
        await fetch(`${GATEWAY_URL}/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId: item.id, quantity: item.quantity }),
        });
      }
      setCart([]);
      await fetchData();
    } finally {
      setLoading(false);
    }
  };

  const totalItems = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartTotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <div className="app-wrapper">
      {/* Top Navbar */}
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand">
            <span className="brand-dot" />
            <h1>Microservices Store</h1>
          </div>
          <div className="cart-pill">
            Cart <span>{totalItems}</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-grid">
        {/* Left Column: Products & Orders */}
        <div className="left-column">
          <section className="section">
            <div className="section-header">
              <h2>Products</h2>
              <span className="muted-text">{products.length} available</span>
            </div>

            <div className="product-grid">
              {products.map((p) => (
                <div key={p.id} className="product-card">
                  <div>
                    <span className="badge">In Stock</span>
                    <h3 className="product-title">{p.name}</h3>
                  </div>
                  <div className="product-footer">
                    <p className="product-price">{formatINR(p.price)}</p>
                    <button className="btn-primary" onClick={() => addToCart(p)}>
                      + Add to Cart
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="section">
            <div className="section-header">
              <h2>Recent Orders</h2>
              <span className="muted-text">{orders.length} completed</span>
            </div>

            {orders.length === 0 ? (
              <div className="empty-card">No orders placed yet.</div>
            ) : (
              <div className="orders-list">
                {orders.map((o) => (
                  <div key={o.id} className="order-row">
                    <div className="order-info">
                      <span className="order-id">#{o.id}</span>
                      <span className="order-name">{o.productName}</span>
                      <span className="order-qty">× {o.quantity}</span>
                    </div>
                    <div className="order-meta">
                      <span className="status-badge">Confirmed</span>
                      <span className="order-price">{formatINR(o.totalPrice)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Sticky Cart */}
        <aside className="cart-sidebar">
          <div className="cart-card">
            <h2>Your Cart ({totalItems})</h2>

            {cart.length === 0 ? (
              <div className="empty-cart">
                <p>Your cart is empty.</p>
                <span>Select items from the catalog to get started.</span>
              </div>
            ) : (
              <>
                <div className="cart-items">
                  {cart.map((item) => (
                    <div key={item.id} className="cart-item">
                      <div className="cart-item-info">
                        <h4>{item.name}</h4>
                        <span>{formatINR(item.price)} each</span>
                      </div>

                      <div className="cart-item-actions">
                        <div className="qty-controls">
                          <button onClick={() => updateQuantity(item.id, -1)}>−</button>
                          <span>{item.quantity}</span>
                          <button onClick={() => updateQuantity(item.id, 1)}>+</button>
                        </div>
                        <span className="item-subtotal">
                          {formatINR(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="cart-summary">
                  <div className="summary-row">
                    <span>Total Amount</span>
                    <strong>{formatINR(cartTotal)}</strong>
                  </div>
                  <button
                    className="btn-checkout"
                    onClick={checkout}
                    disabled={loading}
                  >
                    {loading ? 'Placing Order...' : 'Place Order'}
                  </button>
                </div>
              </>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
