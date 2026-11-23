import { Play } from 'lucide-react';
import type { ResourceMedia } from './exhibitionResources';
import './ExhibitionResourceDetail.css';

export default function ExhibitionMediaThumbs({ media, index, onSelect, inert }: {
  media: readonly ResourceMedia[];
  index: number;
  onSelect: (position: number) => void;
  inert?: boolean;
}) {
  return (
    <div className="resource-thumbs" role="group" aria-label="图片与视频" inert={inert}>
      {media.map((item, position) => (
        <button type="button" key={item.src} aria-pressed={index === position}
          aria-label={'查看' + item.title} onClick={() => onSelect(position)}>
          <span className="resource-thumb-image">
            <img src={item.kind === 'video' ? item.poster : item.src} alt="" loading="lazy" draggable={false} />
            {item.kind === 'video' && (
              <span className="resource-play" aria-hidden="true"><Play size={16} fill="currentColor" /></span>
            )}
          </span>
          <span className="resource-thumb-title">{item.title}</span>
        </button>
      ))}
    </div>
  );
}
