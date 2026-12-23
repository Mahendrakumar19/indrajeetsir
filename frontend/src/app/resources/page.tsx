'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import LeadBanner from '@/components/LeadBanner';
import { API_URL } from '@/lib/api';
import '@/app/home.css';

interface PdfResource {
  id: string;
  title: string;
  description: string;
  tag: string;
  pageSlug?: string;
  size: string;
  fileUrl: string;
}

interface ResourcePageItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  resourceCount?: number;
}

export default function ResourcesPage() {
  const [siteContent, setSiteContent] = useState({
    pdfSectionHeading: 'Free Mains Micro-Notes & Value-Addition PDFs',
    pdfSectionSubheading: 'Download curated sample notes, PYQs, micro-syllabus frameworks, and model copies prepared by Indrajeet Sir.',
    whatsappUrl: 'https://wa.me/919709992093',
  });

  const [pdfList, setPdfList] = useState<PdfResource[]>([]);
  const [pages, setPages] = useState<ResourcePageItem[]>([]);
  const [activeSlug, setActiveSlug] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadContent = () => {
      try {
        const savedContent = localStorage.getItem('indrajeet_site_content');
        if (savedContent) {
          setSiteContent((prev) => ({ ...prev, ...JSON.parse(savedContent) }));
        }
        const savedPdfs = localStorage.getItem('indrajeet_pdf_list');
        if (savedPdfs) {
          const parsed = JSON.parse(savedPdfs);
          if (Array.isArray(parsed)) {
            setPdfList(parsed);
          }
        }
      } catch {}
    };

    loadContent();
    window.addEventListener('storage', loadContent);

    Promise.all([
      fetch(`${API_URL}/resources`).then((r) => r.json()).catch(() => null),
      fetch(`${API_URL}/resource-pages`).then((r) => r.json()).catch(() => null),
    ])
      .then(([resData, pagesData]) => {
        if (Array.isArray(resData)) {
          setPdfList(resData);
          try { localStorage.setItem('indrajeet_pdf_list', JSON.stringify(resData)); } catch {}
        }
        if (Array.isArray(pagesData)) {
          setPages(pagesData);
        }
      })
      .finally(() => setLoading(false));

    return () => window.removeEventListener('storage', loadContent);
  }, []);

  const filteredPdfs = pdfList.filter((item) => {
    const matchesPage = activeSlug === 'all' || (item.pageSlug || 'study-notes') === activeSlug;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      (item.description || '').toLowerCase().includes(q) ||
      (item.tag || '').toLowerCase().includes(q);
    return matchesPage && matchesSearch;
  });

  return (
    <div className="site">
      <Header />

      {/* ── Free Study Material & Resource PDFs Section ── */}
      <section id="resources" className="section-wrap" style={{ paddingTop: '7rem', paddingBottom: '6rem' }}>
        <div className="section-inner text-center">
          <h2 className="section-heading">{siteContent.pdfSectionHeading}</h2>
          <p className="section-subtext">
            {siteContent.pdfSectionSubheading}
          </p>

          {/* Dedicated Resource Pages / Folders */}
          {pages.length > 0 && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '1rem',
                marginTop: '2rem',
                marginBottom: '2.25rem',
                textAlign: 'left',
              }}
            >
              {pages.map((pg) => {
                const count = pdfList.filter((r) => (r.pageSlug || 'study-notes') === pg.slug).length;
                return (
                  <Link
                    key={pg.id}
                    href={`/resources/${pg.slug}`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      padding: '1.25rem 1.35rem',
                      borderRadius: '14px',
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
                      textDecoration: 'none',
                      color: 'inherit',
                      transition: 'transform 0.15s ease, border-color 0.15s ease',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '38px',
                            height: '38px',
                            borderRadius: '10px',
                            background: '#eff6ff',
                            color: '#2563eb',
                          }}
                        >
                          <i className="fa-solid fa-folder-open" aria-hidden="true" />
                        </span>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            padding: '0.2rem 0.65rem',
                            borderRadius: '999px',
                            background: '#f1f5f9',
                            color: '#334155',
                          }}
                        >
                          {count} {count === 1 ? 'PDF' : 'PDFs'}
                        </span>
                      </div>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.35rem' }}>
                        {pg.title}
                      </h3>
                      <p style={{ fontSize: '0.84rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                        {pg.description || 'Browse and download curated PDFs inside this section.'}
                      </p>
                    </div>
                    <div style={{ marginTop: '0.9rem', fontSize: '0.84rem', fontWeight: 700, color: '#2563eb' }}>
                      Open Page →
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Filter Pills & Search */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.85rem',
              marginBottom: '1.5rem',
            }}
          >
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setActiveSlug('all')}
                style={{
                  padding: '0.45rem 0.95rem',
                  borderRadius: '999px',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  border: '1px solid #cbd5e1',
                  cursor: 'pointer',
                  background: activeSlug === 'all' ? '#0f172a' : '#ffffff',
                  color: activeSlug === 'all' ? '#ffffff' : '#334155',
                }}
              >
                All ({pdfList.length})
              </button>
              {pages.map((pg) => {
                const count = pdfList.filter((r) => (r.pageSlug || 'study-notes') === pg.slug).length;
                return (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => setActiveSlug(pg.slug)}
                    style={{
                      padding: '0.45rem 0.95rem',
                      borderRadius: '999px',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      border: '1px solid #cbd5e1',
                      cursor: 'pointer',
                      background: activeSlug === pg.slug ? '#2563eb' : '#ffffff',
                      color: activeSlug === pg.slug ? '#ffffff' : '#334155',
                    }}
                  >
                    {pg.title} ({count})
                  </button>
                );
              })}
            </div>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, PYQs, syllabus..."
              style={{
                padding: '0.55rem 0.95rem',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                fontSize: '0.88rem',
                minWidth: '240px',
                flex: '1 1 240px',
                maxWidth: '340px',
              }}
            />
          </div>

          {loading && pdfList.length === 0 ? (
            <div style={{ padding: '3rem 1rem', color: '#64748b' }}>Loading resources...</div>
          ) : filteredPdfs.length === 0 ? (
            <div
              style={{
                padding: '3rem 1.5rem',
                borderRadius: '14px',
                background: '#f8fafc',
                border: '1px dashed #cbd5e1',
                color: '#64748b',
                marginTop: '1rem',
              }}
            >
              No PDF resources found matching your selection.
            </div>
          ) : (
            <div className="pdf-grid-3d">
              {filteredPdfs.map((item) => (
                <div key={item.id} className="pdf-card-3d">
                  <div>
                    <div className="pdf-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div className="pdf-icon-badge">
                        <i className="fa-solid fa-file-pdf" style={{ fontSize: '1.4rem', color: '#dc2626' }} aria-hidden="true" />
                      </div>
                      {item.tag && (
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '0.2rem 0.6rem',
                            borderRadius: '999px',
                            background: '#eff6ff',
                            color: '#1d4ed8',
                          }}
                        >
                          {item.tag}
                        </span>
                      )}
                    </div>
                    <h3>{item.title}</h3>
                    <p className="pdf-card-desc">{item.description}</p>
                  </div>

                  <div className="pdf-card-footer">
                    <div className="pdf-meta-info">
                      <span className="pdf-meta-pages">PDF Document</span>
                      <span className="pdf-meta-sub">{item.size} • Free Access</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <a
                        href={item.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-pdf-view"
                        title={`Open ${item.title} in new tab`}
                      >
                        <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
                        <span>View</span>
                      </a>
                      <a
                        href={`${item.fileUrl}${item.fileUrl.includes('?') ? '&' : '?'}download=1`}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-pdf-download"
                        title={`Download ${item.title}`}
                      >
                        <i className="fa-solid fa-download" style={{ marginRight: '0.35rem' }} aria-hidden="true" />
                        <span>Download</span>
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── Callback Lead Banner ── */}
      <LeadBanner />

      <Footer />

      {/* Floating WhatsApp Button */}
      <a
        href={siteContent.whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="whatsapp-float-btn"
        aria-label="Direct WhatsApp Consultation"
        title="Direct WhatsApp Consultation with Indrajeet Sir"
      >
        <i className="fa-brands fa-whatsapp" aria-hidden="true" />
      </a>
    </div>
  );
}
