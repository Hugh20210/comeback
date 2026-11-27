export default function Paywall({ onClose, onBuy, onRestore }: {
  onClose: () => void
  onBuy: () => void
  onRestore: () => void
}) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet paywall" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <button className="icon-btn paywall-close" onClick={onClose}>✕</button>
        <div className="paywall-hero">
          <div className="paywall-icon">🌱</div>
          <h2>Comeback Pro</h2>
          <p>For people who are done with all-or-nothing</p>
        </div>
        <div className="paywall-price">
          <strong>$19.99</strong>
          <span>one-time · yours forever</span>
        </div>
        <ul className="paywall-list">
          <li>✅ Unlimited habits (free: 3)</li>
          <li>✅ Custom forgiveness windows</li>
          <li>✅ Export your data anytime</li>
          <li>✅ Every future upgrade included</li>
        </ul>
        <button className="btn primary full big" onClick={onBuy}>Unlock Pro — $19.99</button>
        <button className="restore-btn" onClick={onRestore}>Already purchased? Restore</button>
        <p className="paywall-note">One-time payment via App Store / Google Play. No subscription, no renewal.</p>
      </div>
    </div>
  )
}
