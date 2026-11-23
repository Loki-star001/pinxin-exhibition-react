import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import DownloadPreview from './DownloadPreview';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import SceneArcoIcon from './SceneArcoIcon';
import ExhibitionHallPicker from './ExhibitionHallPicker';
import ExhibitionMap from './ExhibitionMap';
import ExhibitionResourceDetail from './ExhibitionResourceDetail';
import { resources } from './exhibitionResources';
import ExhibitionVisual from './ExhibitionVisual';
import ExhibitionCaseMedia from './ExhibitionCaseMedia';
import { halls, catalog } from './exhibitionContent';
import './ExhibitionLibrary.css';

const sections = [
  { key: 'guide', title: '展厅导览', icon: 'guide' },
  { key: 'products', title: '产品中心', icon: 'product' },
  { key: 'cases', title: '案例展示', icon: 'case' },
  { key: 'resources', title: '获取资料', icon: 'news' },
] as const;

type Section = (typeof sections)[number]['key'];
type HallId = (typeof halls)[number]['id'];

interface SnapshotView {
  id: number;
  section: Section;
  detail: string;
  hallId: HallId;
  scrollTop: number;
  dir: number;
}

export interface ExhibitionLibraryProps {
  onChange: (open: boolean) => void;
}

export default function ExhibitionLibrary({ onChange }: ExhibitionLibraryProps) {
  const [active, setActive] = useState<Section | null>(null);
  const [renderedSection, setRenderedSection] = useState<Section | null>(null);
  const [leavingPanel, setLeavingPanel] = useState(false);

  // Silky directional cross-dissolve state (drives WAAPI in useLayoutEffect)
  const [leavingView, setLeavingView] = useState<SnapshotView | null>(null);
  const swapMetaRef = useRef<{ id: number; fromHeight: number; dir: number; sectionChanged: boolean } | null>(null);
  const transitionSeqRef = useRef(0);

  const [hallId, setHallId] = useState<HallId>(halls[0].id);
  const [detail, setDetail] = useState('');

  const buttonsRef = useRef<Map<Section, HTMLButtonElement>>(new Map());
  const panelRef = useRef<HTMLElement>(null);
  const sheetContentRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const leavingBodyRef = useRef<HTMLDivElement>(null);
  const detailHeadingRef = useRef<HTMLHeadingElement>(null);
  const returnFocusRef = useRef<HTMLElement | SVGElement | null>(null);
  const listScrollTopRef = useRef(0);
  const pendingFocusDetailRef = useRef(false);
  const pendingRestoreListRef = useRef(false);
  const wasPanelOpenRef = useRef(false);

  const selectedIndex = useMemo(() => Math.max(0, sections.findIndex(item => item.key === active)), [active]);
  const displaySection = active ?? renderedSection;
  const current = useMemo(() => sections.find(item => item.key === displaySection), [displaySection]);

  // Run WAAPI panel enter/leave motion from the clicked rail button
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const isNowOpen = Boolean(active);

    if (isNowOpen && !wasPanelOpenRef.current && panel) {
      wasPanelOpenRef.current = true;
      setLeavingPanel(false);
      panel.removeAttribute('inert');
      const trigger = buttonsRef.current.get(active!);
      if (trigger && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        panel.getAnimations().forEach(a => a.cancel());
        const from = trigger.getBoundingClientRect();
        const to = panel.getBoundingClientRect();
        const scale = to.width / (panel.offsetWidth || 1);
        const dx = (from.left - to.left) / scale;
        const dy = (from.top - to.top) / scale;
        const atButton = `translate(${dx}px,${dy}px) scale(${from.width / to.width},${from.height / to.height})`;
        panel.animate(
          [
            { transform: atButton, opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          {
            duration: 300,
            easing: 'cubic-bezier(.22, 1, .36, 1)',
          }
        );
      }
    } else if (!isNowOpen && wasPanelOpenRef.current && panel) {
      wasPanelOpenRef.current = false;
      setLeavingPanel(true);
      panel.setAttribute('inert', '');
      const sectionKey = panel.dataset.section as Section | undefined;
      const trigger = sectionKey ? buttonsRef.current.get(sectionKey) : undefined;
      if (!trigger || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setLeavingPanel(false);
        setRenderedSection(null);
        return;
      }
      panel.getAnimations().forEach(a => a.cancel());
      const from = trigger.getBoundingClientRect();
      const to = panel.getBoundingClientRect();
      const scale = to.width / (panel.offsetWidth || 1);
      const dx = (from.left - to.left) / scale;
      const dy = (from.top - to.top) / scale;
      const atButton = `translate(${dx}px,${dy}px) scale(${from.width / to.width},${from.height / to.height})`;
      const motion = panel.animate(
        [
          { transform: 'none', opacity: 1 },
          { transform: atButton, opacity: 0 },
        ],
        {
          duration: 190,
          easing: 'cubic-bezier(.4, 0, 1, 1)',
        }
      );
      motion.onfinish = () => {
        if (!wasPanelOpenRef.current) {
          setLeavingPanel(false);
          setRenderedSection(null);
        }
      };
    }
  }, [active]);

  // Silky cross-dissolve + smooth height animation on section or detail swap
  useLayoutEffect(() => {
    const meta = swapMetaRef.current;
    if (!meta) return;
    swapMetaRef.current = null;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setLeavingView(null);
      return;
    }

    const contentEl = sheetContentRef.current;
    const incomingEl = bodyRef.current;
    const outgoingEl = leavingBodyRef.current;
    const titleEl = titleRef.current;
    const { id, fromHeight, dir, sectionChanged } = meta;

    // 1. Preserve scroll offset of the outgoing snapshot so it dissolves in place
    if (outgoingEl && leavingView) {
      outgoingEl.scrollTop = leavingView.scrollTop;
    }

    // 2. Smoothly animate .sheet-content height from previous height -> incoming natural height
    if (contentEl && fromHeight > 0) {
      contentEl.getAnimations().forEach(a => a.cancel());
      const toHeight = contentEl.offsetHeight;
      if (Math.abs(toHeight - fromHeight) > 1) {
        contentEl.animate(
          [{ height: `${fromHeight}px` }, { height: `${toHeight}px` }],
          {
            duration: 360,
            easing: 'cubic-bezier(.22, 1, .36, 1)',
          }
        );
      }
    }

    // 3. Soft cross-fade on header title when switching rail sections
    if (sectionChanged && titleEl) {
      titleEl.getAnimations().forEach(a => a.cancel());
      titleEl.animate(
        [
          { opacity: 0, transform: `translate3d(0, ${5 * dir}px, 0)` },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ],
        {
          duration: 280,
          easing: 'cubic-bezier(.22, 1, .36, 1)',
        }
      );
    }

    // 4. Outgoing content dissolves smoothly away
    if (outgoingEl) {
      outgoingEl.getAnimations().forEach(a => a.cancel());
      const outAnim = outgoingEl.animate(
        [
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
          { opacity: 0, transform: `translate3d(0, ${-8 * dir}px, 0) scale(0.988)` },
        ],
        {
          duration: 240,
          easing: 'cubic-bezier(.4, 0, .2, 1)',
          fill: 'forwards',
        }
      );
      outAnim.onfinish = () => {
        if (transitionSeqRef.current === id) {
          setLeavingView(null);
        }
      };
    }

    // 5. Incoming content cross-dissolves smoothly into focus
    if (incomingEl) {
      incomingEl.getAnimations().forEach(a => a.cancel());
      incomingEl.animate(
        [
          { opacity: 0, transform: `translate3d(0, ${10 * dir}px, 0) scale(0.992)`, offset: 0 },
          { opacity: 0, transform: `translate3d(0, ${10 * dir}px, 0) scale(0.992)`, offset: 0.1 },
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)', offset: 1 },
        ],
        {
          duration: 360,
          easing: 'cubic-bezier(.22, 1, .36, 1)',
        }
      );
    }
  }, [active, detail]);

  // Restore focus and scroll before paint.
  useLayoutEffect(() => {
    if (pendingFocusDetailRef.current) {
      pendingFocusDetailRef.current = false;
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
      detailHeadingRef.current?.focus({ preventScroll: true });
    } else if (pendingRestoreListRef.current) {
      pendingRestoreListRef.current = false;
      if (bodyRef.current) bodyRef.current.scrollTop = listScrollTopRef.current;
      returnFocusRef.current?.focus({ preventScroll: true });
      returnFocusRef.current = null;
    }
  }, [detail]);

  const prepareSwap = (dir: number, sectionChanged: boolean) => {
    if (!active) return;
    const fromHeight = sheetContentRef.current?.offsetHeight ?? 0;
    const scrollTop = bodyRef.current?.scrollTop ?? 0;
    const id = ++transitionSeqRef.current;
    swapMetaRef.current = { id, fromHeight, dir, sectionChanged };
    setLeavingView({ id, section: active, detail, hallId, scrollTop, dir });
  };

  const openDetail = (title: string, target: HTMLElement | SVGElement | null) => {
    returnFocusRef.current = target;
    listScrollTopRef.current = bodyRef.current?.scrollTop ?? 0;
    prepareSwap(1, false);
    pendingFocusDetailRef.current = true;
    setDetail(title);
  };

  const backToList = () => {
    prepareSwap(-1, false);
    pendingRestoreListRef.current = true;
    setDetail('');
  };

  const close = (restoreFocus = false) => {
    if (!active) return;
    if (restoreFocus) buttonsRef.current.get(active)?.focus();
    transitionSeqRef.current++;
    swapMetaRef.current = null;
    setLeavingView(null);
    setActive(null);
    setDetail('');
    returnFocusRef.current = null;
    onChange(false);
  };

  const backOrClose = (restoreFocus = false) => {
    if (detail) backToList();
    else close(restoreFocus);
  };

  const openSection = (key: Section) => {
    if (key === active) {
      backOrClose();
      return;
    }
    if (active && active !== key) {
      const prevIdx = sections.findIndex(item => item.key === active);
      const nextIdx = sections.findIndex(item => item.key === key);
      const dir = nextIdx >= prevIdx ? 1 : -1;
      prepareSwap(dir, true);
    } else {
      transitionSeqRef.current++;
      swapMetaRef.current = null;
      setLeavingView(null);
    }
    setRenderedSection(key);
    setActive(key);
    setDetail('');
    returnFocusRef.current = null;
    onChange(true);
  };

  const renderSectionContent = (sec: Section, det: string, hId: HallId, isInteractive: boolean) => {
    const hall = halls.find(h => h.id === hId) ?? halls[0];
    if (sec === 'guide') {
      return <ExhibitionMap key={hId} hallId={hId} groups={hall.groups} places={hall.stops} />;
    }

    if (sec === 'resources') {
      const resDet = resources.find(r => r.title === det);
      return (
        <>
          {resDet && (
            <ExhibitionResourceDetail key={resDet.title} resource={resDet}
              headingRef={isInteractive ? detailHeadingRef : undefined} />
          )}
          <div className="resource-list" style={resDet ? { display: 'none' } : undefined}>
            {resources.map(resource => (
              <article key={resource.title} className="resource-card">
                <h3>{resource.title}</h3>
                <p>{resource.description}</p>
                <button
                  type="button"
                  className="open-resource"
                  aria-label={`查看${resource.title}`}
                  onClick={e => isInteractive && openDetail(resource.title, e.currentTarget)}
                >
                  <ChevronRight size={22} aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
        </>
      );
    }

    const entries = catalog.filter(entry => entry.section === sec);
    const catDet = entries.find(entry => entry.title === det);
    return (
      <>
        {catDet && (
          <article className="item-detail">
            <div className="detail-intro">
              {catDet.section === 'cases' && <small>{catDet.summary} · 应用示例</small>}
              <h3 ref={isInteractive ? detailHeadingRef : undefined} tabIndex={-1}>
                {catDet.title}
              </h3>
              {catDet.section === 'cases' && <p>{catDet.text}</p>}
            </div>
            {catDet.section === 'products' && (
              <>
                <DownloadPreview name={catDet.title+'资料'} description={'扫码获取'+catDet.title+'资料'}
                  text={[catDet.title, catDet.text, ...catDet.detailItems].join('\n')}>
                  <ExhibitionVisual preview={catDet.preview} />
                </DownloadPreview>
                <section className="product-story-section">
                  <h4>产品介绍</h4>
                  <p>{catDet.text}</p>
                  <p>{catDet.introduction}</p>
                </section>
                <ExhibitionVisual preview={catDet.scenarioPreview} />
                <section className="product-story-section">
                  <h4>适用场景</h4>
                  <p>{catDet.scenarioText}</p>
                </section>
              </>
            )}
            {catDet.section === 'cases' && (
              <>
                <ExhibitionCaseMedia key={catDet.preview} preview={catDet.preview} title={catDet.title}
                  downloadText={[catDet.title, catDet.text, ...catDet.detailItems].join('\n')} />
                <div className="detail-block">
                  <h4>应用方式</h4>
                  <ul className="detail-lines" role="list">
                    {catDet.detailItems.map(item => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </article>
        )}
        <div
          className={`catalog${sec === 'cases' ? ' case-grid' : ''}`}
          style={catDet ? { display: 'none' } : undefined}
        >
          {entries.map(entry => (
            <article key={entry.title} className="catalog-entry">
              <ExhibitionVisual preview={entry.preview} />
              <div className="catalog-copy">
                {entry.section === 'cases' && <small>{entry.summary}</small>}
                <h3 className="catalog-title">
                  <span>{entry.title}</span>
                  <ChevronRight size={22} aria-hidden="true" />
                </h3>
                <p>{entry.section === 'products' ? entry.summary : entry.text}</p>
              </div>
              <button type="button" className="open-entry" aria-label={`查看${entry.title}详情`}
                onClick={e => isInteractive && openDetail(entry.title, e.currentTarget)} />
            </article>
          ))}
        </div>
      </>
    );
  };

  return (
    <>
      <nav
        className="hall-rail glass"
        aria-label="展厅功能"
        onKeyDown={e => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            backOrClose(true);
          }
        }}
      >
        <span
          className="rail-selection"
          aria-hidden="true"
          style={{ opacity: active ? 1 : 0, transform: `translateY(${selectedIndex * 124}px)` }}
        />
        {sections.map(item => (
          <button
            key={item.key}
            ref={el => {
              if (el) buttonsRef.current.set(item.key, el);
              else buttonsRef.current.delete(item.key);
            }}
            type="button"
            className={active === item.key ? 'active' : undefined}
            aria-expanded={active === item.key}
            aria-controls={active === item.key ? 'exhibition-panel' : undefined}
            onClick={() => openSection(item.key)}
          >
            <SceneArcoIcon name={item.icon} size={36} />
            <span>{item.title}</span>
          </button>
        ))}
      </nav>

      {current && (active || leavingPanel) && (
        <section
          ref={panelRef}
          data-section={current.key}
          id="exhibition-panel"
          className="hall-sheet glass"
          aria-labelledby="exhibition-panel-title"
          onKeyDown={e => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              backOrClose();
            }
          }}
        >
          <header>
            {detail && (
              <button className="back-button" type="button" aria-label="返回列表" onClick={backToList}>
                <ChevronLeft size={24} aria-hidden="true" />
                返回
              </button>
            )}
            <h2 ref={titleRef} id="exhibition-panel-title">
              {current.title}
            </h2>
            {displaySection === 'guide' && !detail && (
              <ExhibitionHallPicker halls={halls} value={hallId} onChange={setHallId} />
            )}
            <button className="close-button" type="button" aria-label="关闭功能面板" onClick={() => close(false)}>
              <X size={24} aria-hidden="true" />
            </button>
          </header>

          <div ref={sheetContentRef} className="sheet-content">
            {leavingView && (
              <div
                ref={leavingBodyRef}
                key={`leave-${leavingView.id}`}
                className="sheet-body is-leaving"
                inert
              >
                {renderSectionContent(leavingView.section, leavingView.detail, leavingView.hallId, false)}
              </div>
            )}
            {displaySection && (
              <div
                ref={bodyRef}
                key={`${displaySection}-${detail ? 'detail' : 'list'}`}
                className="sheet-body is-current"
              >
                {renderSectionContent(displaySection, detail, hallId, true)}
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
