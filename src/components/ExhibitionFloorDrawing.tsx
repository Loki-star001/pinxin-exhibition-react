import { useId } from 'react';
import { pointsPerGroup, stopNumber, type ExhibitionStop } from './exhibitionContent';

type Wing = {
  outline: string;
  partitions: string;
  labels: [number, number][];
};

const layouts: Record<string, Wing[]> = {
  museum: [
    {
      outline: 'M70 414 Q70 399 86 397 L485 358 Q501 356 506 370 L548 504 Q553 523 534 526 L164 555 Q141 557 125 542 L82 502 Q70 490 70 474 Z',
      partitions: 'M194 377 L209 556 M327 365 L342 548 M334 448 L541 430',
      labels: [[140,466], [268,461], [411,407], [431,484]],
    },
    {
      outline: 'M53 113 Q54 96 74 98 L283 120 Q306 122 325 113 L485 49 Q505 41 512 60 L559 193 Q564 209 547 213 L89 267 Q70 269 67 250 Z',
      partitions: 'M186 98 L202 261 M320 104 L331 243 M433 58 L453 226',
      labels: [[126,183], [258,182], [384,165], [496,148]],
    },
    {
      outline: 'M554 53 Q548 35 566 39 L742 75 Q760 79 770 98 L831 211 Q841 229 837 249 L796 492 Q793 509 776 511 L612 526 Q593 528 595 509 L620 254 Q622 231 614 212 Z',
      partitions: 'M545 143 L846 195 M570 256 L855 282 M560 385 L840 403',
      labels: [[669,116], [706,220], [718,330], [701,452]],
    },
    {
      outline: 'M70 304 Q68 290 84 288 L547 235 Q562 233 566 250 L577 303 Q581 319 563 321 L90 372 Q75 374 74 357 Z',
      partitions: 'M196 264 L206 369 M319 249 L329 356 M440 235 L450 344',
      labels: [[138,322], [262,309], [385,296], [508,282]],
    },
  ],
  pinxin: [
    {
      outline: 'M62 391 Q58 375 76 374 L386 354 Q401 353 412 368 L490 490 Q500 506 482 512 L219 562 Q202 565 186 554 L93 492 Q82 484 79 469 Z',
      partitions: 'M177 319 L205 571 M288 318 L329 582 M308 448 L480 418',
      labels: [[133,435], [251,458], [364,404], [393,483]],
    },
    {
      outline: 'M45 150 Q42 127 65 117 L152 82 Q165 77 183 78 L487 88 Q503 88 509 104 L535 176 Q541 193 522 197 L76 245 Q55 247 53 229 Z',
      partitions: 'M175 48 L194 274 M300 48 L317 245 M417 54 L427 224',
      labels: [[119,172], [244,153], [367,150], [475,146]],
    },
    {
      outline: 'M541 94 Q534 78 551 71 L629 43 Q650 35 665 47 L813 152 Q833 167 831 188 L806 467 Q804 487 785 494 L549 551 Q530 555 522 540 L474 452 Q466 437 481 426 L599 334 Q616 322 609 301 Z',
      partitions: 'M520 149 L865 205 M548 277 L856 315 M448 420 L848 389',
      labels: [[661,126], [702,237], [699,350], [641,462]],
    },
    {
      outline: 'M68 283 Q66 268 83 266 L535 217 Q552 215 557 230 L576 295 Q580 309 563 311 L97 350 Q78 352 75 334 Z',
      partitions: 'M192 216 L207 370 M319 210 L334 360 M440 195 L458 348',
      labels: [[137,302], [262,291], [389,278], [512,266]],
    },
  ],
};

interface DrawingProps {
  hallId: string;
  places: readonly ExhibitionStop[];
}

export default function ExhibitionFloorDrawing({ hallId, places }: DrawingProps) {
  const drawingId = useId();
  const wings = layouts[hallId] ?? layouts.museum;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 874 600" role="img" aria-label="展厅分区地图">
      <g transform="translate(60 38)" aria-label="示意北向">
        <text textAnchor="middle" fill="#263957" fontWeight="700" fontSize="23">北</text>
        <path d="M0 8L-11 39L0 32L11 39Z" fill="#263957" />
      </g>
      {wings.map((wing, group) => {
        const clipId = `${drawingId}-wing-${group}`;
        return (
          <g key={group}>
            <defs><clipPath id={clipId}><path d={wing.outline} /></clipPath></defs>
            <path d={wing.outline} transform="translate(0 5)" fill="#72AAFE" aria-hidden="true" />
            <path d={wing.outline} fill="#A5D2FF" />
            <path d={wing.partitions} clipPath={`url(#${clipId})`} fill="none" stroke="#f5f8fb" strokeWidth="3" />
            {wing.labels.map(([x, y], slot) => {
              const index = group * pointsPerGroup + slot;
              const place = places[index];
              return (
                <g key={place.title} textAnchor="middle">
                  <text x={x} y={y - 4} fill="#3a506e" fontSize="17" fontWeight="700">{stopNumber(index)}</text>
                  <text x={x} y={y + 20} fill="#263957" fontSize="18" fontWeight="600">{place.title}</text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
