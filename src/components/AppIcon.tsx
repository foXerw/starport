import {
  Orbit,
  Feather,
  Image,
  BookOpen,
  Leaf,
  StickyNote,
  Palette,
  Camera,
  Network,
  SquareTerminal,
  Music,
  Cloud,
  Heart,
  Globe,
  CodeXml,
  Gamepad2,
  type LucideIcon,
} from 'lucide-react';
import type { IconName } from '../lib/catalog';

export const symbols: Record<IconName, [LucideIcon, string, string, string]> = {
  orbit: [Orbit, '星轨', '#a998ff', '#5442ca'],
  feather: [Feather, '羽毛', '#79b6ff', '#3358dc'],
  picture: [Image, '相册', '#c195ff', '#7441d4'],
  book: [BookOpen, '书本', '#ffae6c', '#da5936'],
  leaf: [Leaf, '叶子', '#61d8b5', '#12867a'],
  note: [StickyNote, '便签', '#ffdc73', '#e8921b'],
  palette: [Palette, '调色板', '#ff9cbc', '#cf456c'],
  camera: [Camera, '相机', '#8da4c9', '#3a496e'],
  tree: [Network, '网络', '#70dfed', '#0a82b4'],
  terminal: [SquareTerminal, '终端', '#8997ac', '#33415e'],
  music: [Music, '音乐', '#da81ff', '#8d40d4'],
  cloud: [Cloud, '云朵', '#90daff', '#287bc2'],
  heart: [Heart, '爱心', '#ff96ad', '#bb3654'],
  globe: [Globe, '地球', '#7eacff', '#3851b9'],
  code: [CodeXml, '代码', '#91d3ab', '#317653'],
  game: [Gamepad2, '游戏', '#afaaff', '#5f56d9'],
};

export function AppIcon({ icon }: { icon: string }) {
  if (icon.startsWith('data:image/')) return <img className="app-icon custom" alt="" src={icon} />;
  const [Glyph, , start, end] = symbols[icon as IconName] || symbols.orbit;
  return (
    <span
      className="app-icon"
      aria-hidden="true"
      style={{ background: 'linear-gradient(145deg,' + start + ',' + end + ')' }}
    >
      <Glyph strokeWidth={1.8} />
    </span>
  );
}
