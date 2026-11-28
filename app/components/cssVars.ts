//==============================================================================
// cssVars.ts - turn a `--name: value; --other: value;` string (e.g.
// noteColorVars() in common/notes.ts) into a React `style` object, so CSS
// custom properties can be set inline.
//==============================================================================

import type { CSSProperties } from 'react';

export function cssVars(declarations: string): CSSProperties {
  const style: Record<string, string> = {};
  for (const part of declarations.split(';')) {
    const i = part.indexOf(':');
    if (i > 0) style[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return style as CSSProperties;
}
