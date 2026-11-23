import { useState } from 'react';
import DownloadPreview from './DownloadPreview';
import ExhibitionMediaThumbs from './ExhibitionMediaThumbs';
import { caseMedia } from './exhibitionResources';

export default function ExhibitionCaseMedia({ preview, title, downloadText }: {
  preview: keyof typeof caseMedia;
  title: string;
  downloadText: string;
}) {
  const [index, setIndex] = useState(0);
  const media = caseMedia[preview];
  const selected = media[index];

  return (
    <DownloadPreview name={title + '资料'} description={'扫码获取' + title + '资料'} text={downloadText}
      belowPreview={<ExhibitionMediaThumbs media={media} index={index} onSelect={setIndex} />}>
      <div className="resource-preview">
        <div className="resource-media-stage">
          {selected.kind === 'video' ? (
            <video key={selected.src} src={selected.src} poster={selected.poster}
              aria-label={selected.title} controls playsInline preload="metadata" />
          ) : (
            <img src={selected.src} alt={selected.title} draggable={false} />
          )}
        </div>
      </div>
    </DownloadPreview>
  );
}
