import { createElement } from 'react';
import icons from './sceneArcoIcons.json';
import './SceneArcoIcon.css';

interface IconShape {
  tag: string;
  attrs: Record<string, string | number>;
}

interface IconDef {
  name: string;
  shapes: IconShape[];
}

const iconMap = icons as Record<string, IconDef>;

function toReactSvgAttrs(attrs: Record<string, string | number>) {
  const out: Record<string, string | number> = {};
  for (const [key, val] of Object.entries(attrs)) {
    const reactKey = key.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
    out[reactKey] = val;
  }
  return out;
}

export interface SceneArcoIconProps {
  name: string;
  size?: number;
}

// Exact outline paths from @arco-design/web-react 2.66.16, MIT.
export default function SceneArcoIcon({ name, size }: SceneArcoIconProps) {
  const definition = iconMap[name] || iconMap.search;
  return (
    <svg
      className="scene-arco-icon"
      data-arco-icon={definition.name}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={4}
      strokeLinecap="butt"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      style={size ? { width: `${size}px`, height: `${size}px` } : undefined}
    >
      {definition.shapes.map((shape, index) =>
        createElement(shape.tag, { key: index, ...toReactSvgAttrs(shape.attrs) })
      )}
    </svg>
  );
}
