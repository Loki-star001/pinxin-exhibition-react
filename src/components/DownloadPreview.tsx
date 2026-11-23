import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { ShareCode } from './ShareCode';
import './DownloadPreview.css';

export function mapDownloadUrl(id: string) {
  const origin = import.meta.env.VITE_EXHIBITION_PUBLIC_URL ||
    document.querySelector<HTMLMetaElement>('meta[name="exhibition-map-origin"]')?.content || document.baseURI;
  return new URL('maps/' + id + '.svg', origin).href;
}

export default function DownloadPreview({ name, text, description, children, belowPreview }: {
  name: string; text: string; description: string; children: ReactNode; belowPreview?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const preview = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dismiss = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) dismiss.current?.focus({preventScroll:true}); }, [open]);
  function close() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus({preventScroll:true}));
  }
  return <><div className="download-preview" onKeyDown={e=>{
    if(open && e.key === 'Escape') { e.stopPropagation(); close(); }
  }}>
    <div ref={preview} inert={open}>{children}</div>
    {!open && <button ref={trigger} type="button" className="download-icon" aria-label={'下载'+name}
      onClick={() => {
        preview.current?.querySelector('video')?.pause();
        setOpen(true);
      }}>
      <Download size={22} aria-hidden="true" />
      <span>{name === '地图' ? '下载地图' : '下载资料'}</span>
    </button>}
    {open && <div className="download-overlay" role="dialog" aria-label={name+'二维码'}>
      <ShareCode text={text} label={description}/>
      <button ref={dismiss} type="button" onClick={close}>关闭</button>
    </div>}
  </div>
  {belowPreview && <div inert={open}>{belowPreview}</div>}
  </>;
}
