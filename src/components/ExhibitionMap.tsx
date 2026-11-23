import ExhibitionFloorDrawing from './ExhibitionFloorDrawing';
import DownloadPreview, { mapDownloadUrl } from './DownloadPreview';
import { pointsPerGroup, stopNumber, type ExhibitionStop } from './exhibitionContent';
import './ExhibitionMap.css';

export interface ExhibitionMapProps {
  hallId: string;
  groups: readonly string[];
  places: readonly ExhibitionStop[];
}

export default function ExhibitionMap({ hallId, groups, places }: ExhibitionMapProps) {
  return (
    <>
      <DownloadPreview name="地图" text={mapDownloadUrl(hallId)} description="扫码下载当前展厅导览图">
        <figure className="floor-plan">
          <ExhibitionFloorDrawing hallId={hallId} places={places} />
        </figure>
      </DownloadPreview>
      <div className="map-sections" aria-label="场馆分区">
        {groups.map((name, group) => <section key={name} className="map-section">
          <h3>{name}</h3>
          <div className="map-key">
            {places.slice(group * pointsPerGroup, (group + 1) * pointsPerGroup).map((place,i) => <div key={place.title} className="map-item">
              <b>{stopNumber(group * pointsPerGroup + i)}</b><span>{place.title}</span>
            </div>)}
          </div>
        </section>)}
      </div>
    </>
  );
}

