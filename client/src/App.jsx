import { useEffect, useState } from 'react';

const GATEWAY_URL = import.meta.env.VITE_GATEWAY_URL || 'http://localhost:5000/api';

export default function App() {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    const [prodRes, ordRes] = await Promise.all([
      fetch(`${GATEWAY_URL}/products`),
      fetch(`${GATEWAY_URL}/orders`)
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

  const checkout = async () => {
    setLoading(true);
    try {
      for (const item of cart) {
        await fetch(`${GATEWAY_URL}/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId: item.id, quantity: item.quantity })
        });
      }
      setCart([]);
      await fetchData();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 800, margin: '2rem auto', fontFamily: 'sans-serif' }}>
      <h1>Microservices Store</h1>

      <h2>Products</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
        {products.map((p) => (
          <div key={p.id} style={{ border: '1px solid #ccc', padding: '1rem', borderRadius: 8 }}>
            <h3>{p.name}</h3>
            <p>₹{p.price}</p>
            <button onClick={() => addToCart(p)}>Add to Cart</button>
          </div>
        ))}
      </div>

      <h2>Cart ({cart.reduce((sum, i) => sum + i.quantity, 0)} items)</h2>
      {cart.length === 0 ? (
        <p>Your cart is empty.</p>
      ) : (
        <div>
          <ul>
            {cart.map((item) => (
              <li key={item.id}>
                {item.name} x {item.quantity} — ₹{item.price * item.quantity}
              </li>
            ))}
          </ul>
          <button onClick={checkout} disabled={loading}>
            {loading ? 'Placing Order...' : 'Checkout'}
          </button>
        </div>
      )}

      <h2>Recent Orders</h2>
      <ul>
        {orders.map((o) => (
          <li key={o.id}>
            Order #{o.id}: {o.productName} (x{o.quantity}) — ₹{o.totalPrice}
          </li>
        ))}
      </ul>
    </div>
  );
}
