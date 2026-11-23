import { useMemo } from 'react';
import QRCode from 'qrcode';

function makeQrImage(text: string): string {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const size = modules.size + 8;
  const runs: string[] = [];
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (!modules.get(y, x)) continue;
      const start = x;
      while (x + 1 < modules.size && modules.get(y, x + 1)) x++;
      runs.push('M' + (start + 4) + ' ' + (y + 4) + 'h' + (x - start + 1) + 'v1H' + (start + 4) + 'z');
    }
  }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size +
    '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="' + runs.join('') + '"/></svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export function ShareCode({ text, label }: { text: string; label: string }) {
  const image = useMemo(() => {
    try { return makeQrImage(text); } catch { return ''; }
  }, [text]);
  return <div className="resource-scan">
    {image && <img src={image} alt={label + '二维码'} width={296} height={296} />}
    <p>{image ? label : '二维码暂不可用'}</p>
  </div>;
}
