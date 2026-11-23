import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Plugin, ViteDevServer, PreviewServer } from 'vite';
import ExhibitionFloorDrawing from './src/components/ExhibitionFloorDrawing';
import { halls } from './src/components/exhibitionContent';

function mapFile(hall: typeof halls[number]) {
  return renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="824" viewBox="0 0 874 600" fontFamily="sans-serif">
      <rect width="874" height="600" fill="#f8fafc"/>
      <ExhibitionFloorDrawing hallId={hall.id} places={hall.stops} />
    </svg>
  );
}

// Phones cannot reach the kiosk's localhost. Share just the two map downloads on its private LAN.
export function exhibitionMapDownloads(): Plugin {
  const maps = halls.map(hall => ({ path: 'maps/'+hall.id+'.svg', name: hall.title+'.svg', svg: mapFile(hall) }));
  let origin = '';
  async function serve(server: ViteDevServer | PreviewServer) {
    const interfaces = Object.entries(networkInterfaces()).sort(([a],[b]) =>
      Number(/wlan|wi-fi|ethernet$/i.test(b)) - Number(/wlan|wi-fi|ethernet$/i.test(a)));
    const ip = interfaces.flatMap(([,entries]) => entries ?? []).find(n => n.family==='IPv4' && !n.internal &&
      /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))?.address;
    const handler: import('node:http').RequestListener = (req,res) => {
      const map = maps.find(m => '/'+m.path === req.url);
      if (!map || !['GET','HEAD'].includes(req.method ?? '')) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type':'image/svg+xml; charset=utf-8', 'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(map.name) });
      res.end(req.method === 'HEAD' ? undefined : map.svg);
    };
    server.middlewares.use((req,res,next) => maps.some(m => '/'+m.path===req.url) ? handler(req,res) : next());
    if (!ip) return;
    const files = createServer(handler);
    server.httpServer?.once('close',()=>files.close());
    await new Promise<void>(resolve => {
      files.once('error',()=>resolve());
      files.listen(0,ip,()=>{
        const address = files.address();
        if (address && typeof address !== 'string') origin = 'http://'+ip+':'+address.port+'/';
        resolve();
      });
    });
    server.middlewares.use((req,res,next) => {
      if (req.url === '/map-origin.json') { res.setHeader('Content-Type','application/json'); res.end(JSON.stringify({origin})); }
      else next();
    });
  }
  return {
    name:'exhibition-map-downloads',
    configureServer:serve,
    configurePreviewServer:serve,
    transformIndexHtml() { return origin ? [{tag:'meta',attrs:{name:'exhibition-map-origin',content:origin},injectTo:'head'}] : []; },
    generateBundle() { for(const map of maps) this.emitFile({type:'asset', fileName:map.path, source:map.svg}); },
  };
}

