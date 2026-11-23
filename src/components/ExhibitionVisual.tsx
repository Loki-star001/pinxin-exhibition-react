import { exhibitionPhotos } from './exhibitionPhotos';
import './ExhibitionVisual.css';

export default function ExhibitionVisual({ preview }: {
  preview: keyof typeof exhibitionPhotos;
}) {
  const photo = exhibitionPhotos[preview];
  return (
    <div className="catalog-visual">
      <img src={photo.src} alt={photo.title} draggable={false} />
    </div>
  );
}
