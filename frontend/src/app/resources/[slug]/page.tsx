'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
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
}

export default function ResourceCategoryPage() {
  const params = useParams();
  const slug = String(params?.slug || '').toLowerCase();

  const [pageInfo, setPageInfo] = useState<ResourcePageItem | null>(null);
  const [pdfList, setPdfList] = useState<PdfResource[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    Promise.all([
      fetch(`${API_URL}/resource-pages`).then((r) => r.json()).catch(() => []),
      fetch(`${API_URL}/resources?pageSlug=${encodeURIComponent(slug)}`).then((r) => r.json()).catch(() => []),
    ])
      .then(([pagesData, resourcesData]) => {
        if (Array.isArray(pagesData)) {
          const found = pagesData.find((p: ResourcePageItem) => p.slug === slug) || null;
          setPageInfo(found);
        }
        if (Array.isArray(resourcesData)) {
          setPdfList(resourcesData);
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const filteredPdfs = pdfList.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    return (
      !q ||
      item.title.toLowerCase().includes(q) ||
      (item.description || '').toLowerCase().includes(q) ||
      (item.tag || '').toLowerCase().includes(q)
    );
  });

  const displayTitle = pageInfo?.title || slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const displayDesc =
    pageInfo?.description || 'Free downloadable PDF study material, PYQs, and curated notes prepared by Indrajeet Sir.';

  return (
    <div className="site">
      <Header />

      <section className="section-wrap" style={{ paddingTop: '7rem', paddingBottom: '6rem' }}>
        <div className="section-inner">
          <div style={{ marginBottom: '1.25rem' }}>
            <Link
              href="/resources"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.88rem',
                fontWeight: 700,
                color: '#2563eb',
                textDecoration: 'none',
              }}
            >
              ← Back to All Resources
            </Link>
          </div>

          <div className="text-center" style={{ marginBottom: '2rem' }}>
            <h1 className="section-heading">{displayTitle}</h1>
            <p className="section-subtext">{displayDesc}</p>
            <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'center' }}>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search inside ${displayTitle}...`}
                style={{
                  padding: '0.6rem 1rem',
                  borderRadius: '10px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.9rem',
                  width: '100%',
                  maxWidth: '420px',
                }}
              />
            </div>
          </div>

          {loading ? (
            <div className="text-center" style={{ padding: '3rem 1rem', color: '#64748b' }}>
              Loading PDFs...
            </div>
          ) : filteredPdfs.length === 0 ? (
            <div
              className="text-center"
              style={{
                padding: '3rem 1.5rem',
                borderRadius: '14px',
                background: '#f8fafc',
                border: '1px dashed #cbd5e1',
                color: '#64748b',
              }}
            >
              No PDFs uploaded in this page yet. Check back soon or browse all resources.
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

      <LeadBanner />
      <Footer />
    </div>
  );
}
