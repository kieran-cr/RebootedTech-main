import React from 'react';

const COVERAGE_AREAS = [
  'Central MK',
  'Buckingham',
  'Bletchley',
  'Winslow',
  'Fenny Stratford',
  'Leighton Buzzard',
  'Wolverton',
  'Dunstable',
  'Stony Stratford',
  'Bedford',
  'Newport Pagnell',
  'Olney',
  'Broughton',
  'Towcester',
  'Brooklands',
  'Northampton',
  'Shenley Brook End',
  'Aylesbury',
  'Shenley Church End',
  'Great Linford',
  'Campbell Park',
  'Oakgrove',
  'Wavendon',
  'Middleton',
  'Monkston',
  'Tattenhoe',
  'Emerson Valley',
  'Westcroft',
  'Kingsmead',
  'Furzton',
  'Walnut Tree',
  'Woughton on the Green',
  'Bradwell',
  'Stantonbury'
];

const SERVICES = [
  {
    icon: '📱',
    title: 'Phone Repairs',
    description: 'Apple and Samsung phone repairs, screen replacements, battery swaps, charging issues and more.'
  },
  {
    icon: '💻',
    title: 'Laptop & Computer Repairs',
    description: 'Repairs for Mac and Windows machines, software issues, hardware faults and everyday troubleshooting.'
  },
  {
    icon: '📟',
    title: 'Tablet Repairs',
    description: 'Fast service for Apple and Samsung tablets, including screen and button repairs.'
  },
  {
    icon: '🛠️',
    title: 'Data Recovery',
    description: 'Recovery support for damaged, water-logged or failing devices to help protect important files.'
  },
  {
    icon: '⚙️',
    title: 'Computer Upgrades',
    description: 'Performance upgrades, storage improvements and component refreshes to extend the life of your device.'
  },
  {
    icon: '🧩',
    title: 'Custom Built PCs',
    description: 'Tailored desktop builds for work, gaming and specialist use with expert advice from start to finish.'
  }
];

function LocationsServicesPage({ onBack, onBook }) {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-subtle)', padding: '2rem 1rem 3rem' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <button
          onClick={onBack}
          className="btn"
          style={{ marginBottom: '1.5rem', background: 'rgba(255,107,0,0.1)', color: 'var(--primary)', border: '1px solid rgba(255,107,0,0.2)' }}
        >
          ← Back to Home
        </button>

        <section className="glass" style={{ padding: 'clamp(1.5rem, 3vw, 2.5rem)', borderRadius: 24, marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ flex: 1, minWidth: 280 }}>
              <p style={{ color: 'var(--primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em', fontSize: '0.8rem', marginBottom: '0.7rem' }}>
                Locations & Services
              </p>
              <h1 style={{ fontSize: 'clamp(2rem, 4vw, 2.8rem)', fontWeight: 800, color: 'var(--text-main)', marginBottom: '0.8rem', letterSpacing: '-0.03em' }}>
                Service coverage across Milton Keynes and nearby areas
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '1rem', lineHeight: 1.7, maxWidth: 700 }}>
                Rebooted Tech provides repair and support services for customers across Milton Keynes and the surrounding towns, with a broad range of device fixes and upgrade options.
              </p>
            </div>
            <div style={{ background: 'linear-gradient(135deg, rgba(255,107,0,0.12), rgba(255,133,51,0.2))', border: '1px solid rgba(255,107,0,0.18)', borderRadius: 18, padding: '1.1rem 1.25rem', minWidth: 240 }}>
              <div style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '1.1rem', marginBottom: '0.3rem' }}>Fast local support</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: 1.6 }}>Same-day care for many repairs with a friendly, local service.</div>
            </div>
          </div>
        </section>

        <section style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: '1.15fr 0.85fr' }}>
          <div className="glass" style={{ padding: 'clamp(1.25rem, 3vw, 1.75rem)', borderRadius: 22 }}>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '1rem' }}>Areas we cover</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.7rem' }}>
              {COVERAGE_AREAS.map((area) => (
                <span key={area} style={{ background: 'rgba(255,107,0,0.1)', border: '1px solid rgba(255,107,0,0.18)', borderRadius: 999, padding: '0.55rem 0.9rem', color: 'var(--primary)', fontSize: '0.92rem', fontWeight: 600 }}>
                  {area}
                </span>
              ))}
            </div>
          </div>

          <div className="glass" style={{ padding: 'clamp(1.25rem, 3vw, 1.75rem)', borderRadius: 22 }}>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '1rem' }}>Why customers choose us</h2>
            <ul style={{ listStyle: 'none', display: 'grid', gap: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
              <li style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}><span style={{ color: 'var(--primary)', fontWeight: 800 }}>✓</span> Professional repairs for phones, laptops and tablets</li>
              <li style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}><span style={{ color: 'var(--primary)', fontWeight: 800 }}>✓</span> Friendly local support across the surrounding areas</li>
              <li style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}><span style={{ color: 'var(--primary)', fontWeight: 800 }}>✓</span> Advice on upgrades and custom builds for home or work</li>
            </ul>
          </div>
        </section>

        <section style={{ marginTop: '1.5rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.2rem' }}>
            <p style={{ color: 'var(--primary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em', fontSize: '0.8rem', marginBottom: '0.6rem' }}>Services offered</p>
            <h2 style={{ fontSize: 'clamp(1.7rem, 3vw, 2.2rem)', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.025em' }}>Repair, recovery and upgrade services</h2>
          </div>
          <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
            {SERVICES.map((service) => (
              <div key={service.title} className="glass" style={{ padding: '1.25rem', borderRadius: 18 }}>
                <div style={{ fontSize: '1.9rem', marginBottom: '0.8rem' }}>{service.icon}</div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '0.45rem' }}>{service.title}</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', lineHeight: 1.6 }}>{service.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="glass" style={{ marginTop: '1.5rem', padding: '1.4rem 1.5rem', borderRadius: 20, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '0.35rem' }}>Ready to book a repair?</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>Get in touch for a quote or to arrange a visit for your device.</p>
          </div>
          <button onClick={onBook} className="hero-btn-primary">Book a Repair →</button>
        </section>
      </div>
    </div>
  );
}

export default LocationsServicesPage;
