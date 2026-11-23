import { useEffect, useRef, useState, type Ref } from 'react';
import { QrCode } from 'lucide-react';
import ExhibitionMediaThumbs from './ExhibitionMediaThumbs';
import { ShareCode } from './ShareCode';
import { mapDownloadUrl } from './DownloadPreview';
import type { resources } from './exhibitionResources';
import './ExhibitionResourceDetail.css';

type Resource = typeof resources[number];

export default function ExhibitionResourceDetail({ resource, headingRef }: {
  resource: Resource;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const [index, setIndex] = useState(0);
  const [qrOpen, setQrOpen] = useState(false);
  const qrButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const media = resource.media[index];
  const qrText = resource.mapId ? mapDownloadUrl(resource.mapId) : [resource.title, ...resource.lines].join('\n');

  useEffect(() => {
    if (qrOpen) closeButton.current?.focus({ preventScroll: true });
  }, [qrOpen]);

  function closeQr() {
    setQrOpen(false);
    qrButton.current?.focus({ preventScroll: true });
  }

  return (
    <article className="item-detail resource-detail" onKeyDown={event => {
      if (event.key === 'Escape' && qrOpen) {
        event.stopPropagation();
        closeQr();
      }
    }}>
      <div className="detail-intro">
        <div className="resource-detail-title">
          <h3 ref={headingRef} tabIndex={-1}>{resource.title}</h3>
          <button ref={qrButton} type="button" className="resource-qr-button"
            aria-haspopup="dialog" aria-expanded={qrOpen} onClick={() => {
              if (qrOpen) closeQr();
              else {
                video.current?.pause();
                setQrOpen(true);
              }
            }}>
            <QrCode size={23} aria-hidden="true" />
            获取资料
          </button>
        </div>
        <p>{resource.description}</p>
      </div>

      <div className="resource-preview">
        <div className="resource-media-stage" inert={qrOpen}>
          {media.kind === 'video' ? (
            <video ref={video} key={media.src} src={media.src} poster={media.poster}
              aria-label={media.title} controls playsInline preload="metadata" />
          ) : (
            <img src={media.src} alt={media.title} draggable={false} />
          )}
        </div>
        {qrOpen && (
          <div className="resource-qr-overlay" role="dialog" aria-label={resource.title + '二维码'}>
            <ShareCode text={qrText} label={resource.mapId ? '扫码下载地图' : '扫码获取文字资料'} />
            <button ref={closeButton} type="button" onClick={closeQr}>关闭</button>
          </div>
        )}
      </div>

      <ExhibitionMediaThumbs media={resource.media} index={index} onSelect={setIndex} inert={qrOpen} />

      <div className="detail-block">
        <h4>资料目录</h4>
        <ul className="detail-lines">
          {resource.lines.slice(0, 4).map(line => <li key={line}>{line}</li>)}
        </ul>
        {resource.lines.length > 4 && (
          <p className="resource-lines-more">
            ……（共 {resource.lines.length} 项，请点击右上角「获取资料」扫码下载后查看完整内容）
          </p>
        )}
      </div>
    </article>
  );
}
